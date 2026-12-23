import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Object3D, Vector3 } from "three";
import ReactThreeTestRenderer from "@react-three/test-renderer";
import { createElement as h, createRef, Fragment, StrictMode, Suspense, type ComponentRef, type ReactNode } from "react";
import * as kit from "../src/index.ts";
import * as components from "../src/react/index.ts";

const { Beaker, Bubbles, Burette, ConicalFlask, Flame, Held, Hotplate, OpenVessel, Plume, Pour, RoundBottomFlask, Shade, Stand, Steam, TestTube } = components;
const { TestTubeRack, useVessel } = components;

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const act = ReactThreeTestRenderer.act;
const render = (node: ReactNode) => ReactThreeTestRenderer.create(h(StrictMode, null, node));
type Renderer = Awaited<ReturnType<typeof render>>;
const update = (renderer: Renderer, node: ReactNode) => renderer.update(h(StrictMode, null, node));

/** One frame at a time, so that what a frame changes is rendered before the next. */
async function frames(renderer: Renderer, seconds: number) {
  for (let i = 0; i < seconds * 30; i++) await act(() => renderer.advanceFrames(1, 1 / 30));
}

function rig() {
  const beaker = createRef<ComponentRef<typeof Beaker>>(), flask = createRef<ComponentRef<typeof ConicalFlask>>();
  const stream = createRef<kit.Pour>();
  const scene = (pouring = true, source = true) => h(Fragment, null,
    // Ahead of both vessels, so their refs are empty when it first renders.
    pouring && h(Pour, { key: "pour", from: beaker, to: flask, ref: stream }),
    source && h(Beaker, { key: "beaker", ref: beaker, defaultVolume: 150, color: "royalblue", position: [0.117, 0.168, 0], rotation: [0, 0, 1.2] }),
    h(ConicalFlask, { key: "flask", ref: flask }));
  return { beaker, flask, stream, scene };
}

test("a component makes the class and passes props to it", async () => {
  const ref = createRef<ComponentRef<typeof Beaker>>();
  await render(h(Beaker, { ref, volume: 120, color: "royalblue", position: [1, 2, 3], name: "mine" }));
  const beaker = ref.current!;
  assert.ok(beaker instanceof kit.Beaker);
  assert.equal(beaker.volume, 120);
  assert.equal(beaker.color.getHexString(), "4169e1");
  assert.deepEqual(beaker.position.toArray(), [1, 2, 3]);
  assert.equal(beaker.name, "mine");
});

test("volume is written when the number changes, and left alone otherwise", async () => {
  const ref = createRef<ComponentRef<typeof Beaker>>();
  const renderer = await render(h(Beaker, { ref, volume: 100 }));
  ref.current!.volume = 40;
  await update(renderer, h(Beaker, { ref, volume: 100, name: "again" }));
  assert.equal(ref.current!.volume, 40);
  await update(renderer, h(Beaker, { ref, volume: 80 }));
  assert.equal(ref.current!.volume, 80);
});

test("defaultVolume fills once, even with a new ref function on every render", async () => {
  let beaker!: kit.Beaker;
  const element = (defaultVolume: number) => h(Beaker, { ref: (made: kit.Beaker | null) => void (made && (beaker = made)), defaultVolume });
  const renderer = await render(element(100));
  assert.equal(beaker.volume, 100);
  beaker.volume = 30;
  await update(renderer, element(100));
  await update(renderer, element(150));
  assert.equal(beaker.volume, 30);
});

test("open turns the burette, and the ref has its own type", async () => {
  const ref = createRef<ComponentRef<typeof Burette>>();
  await render(h(Burette, { ref, open: 0.2, reading: 10 }));
  assert.equal(ref.current!.open, 0.2);
  assert.equal(Math.round(ref.current!.reading), 10);
});

test("a custom vessel takes its outlines as args, and new args make a new one", async () => {
  const ref = createRef<ComponentRef<typeof OpenVessel>>();
  const tube = (height: number) => h(OpenVessel, { ref, volume: 5, args: [[[0, 0], [0.01, 0], [0.01, height]], [[0.011, 0], [0.011, height]]] });
  const renderer = await render(tube(0.1));
  const first = ref.current!;
  await update(renderer, tube(0.2));
  assert.notEqual(ref.current, first);
  assert.ok(ref.current!.capacity > first.capacity);
  assert.equal(ref.current!.volume, 5);
});

test("Pour waits for both refs, then moves liquid and loses none", async () => {
  const { beaker, flask, stream, scene } = rig();
  const renderer = await render(scene());
  await frames(renderer, 2);
  assert.ok(stream.current instanceof kit.Pour);
  assert.ok(flask.current!.volume > 20, `flask got ${flask.current!.volume}`);
  assert.ok(Math.abs(beaker.current!.volume + flask.current!.volume + stream.current.inFlight - 150) < 1e-6);
});

test("taking the Pour away mid pour stops it and frees it", async () => {
  const { beaker, stream, scene } = rig();
  const renderer = await render(scene());
  await frames(renderer, 1);
  let disposed = 0;
  stream.current!.addEventListener("dispose" as never, () => disposed++);
  await update(renderer, scene(false));
  // Disposal waits for an idle moment.
  await new Promise((done) => setTimeout(done, 100));
  assert.equal(disposed, 1);
  const left = beaker.current!.volume;
  await frames(renderer, 1);
  assert.equal(beaker.current!.volume, left);
});

test("taking a vessel away mid pour takes the Pour with it, and it comes back", async () => {
  const { flask, stream, scene } = rig();
  const renderer = await render(scene());
  await frames(renderer, 1);
  await update(renderer, scene(true, false));
  await frames(renderer, 0.2);
  assert.equal(stream.current, null);
  const left = flask.current!.volume;
  await frames(renderer, 0.5);
  assert.equal(flask.current!.volume, left);
  await update(renderer, scene());
  await frames(renderer, 1);
  assert.ok(flask.current!.volume > left);
});

test("onDrop and onEmpty listen with the latest handler", async () => {
  const { beaker, stream, scene } = rig();
  const heard: string[] = [];
  const element = (label: string) => h(Fragment, null, scene(),
    h(Beaker, { ref: beaker, onEmpty: () => heard.push(`empty ${label}`) }),
    h(Pour, { from: beaker, to: beaker, ref: stream, onDrop: ({ volume }) => heard.push(`drop ${label} ${volume}`) }));
  const renderer = await render(element("old"));
  await frames(renderer, 0.2);
  await update(renderer, element("new"));
  stream.current!.dispatchEvent({ type: "drop", volume: 0.05 } as never);
  beaker.current!.dispatchEvent({ type: "empty" } as never);
  assert.deepEqual(heard, ["drop new 0.05", "empty new"]);
});

test("a vessel that suspends arrives later and still gets poured into", async () => {
  const { beaker, flask, stream } = rig();
  let arrive!: () => void, there = false;
  const waiting = new Promise<void>((done) => (arrive = done)).then(() => void (there = true));
  // Thrown by hand, which suspends in React 18 and 19 alike.
  const Late = () => {
    if (!there) throw waiting;
    return h(ConicalFlask, { ref: flask });
  };
  const renderer = await render(h(Fragment, null,
    h(Beaker, { ref: beaker, defaultVolume: 150, position: [0.117, 0.168, 0], rotation: [0, 0, 1.2] }),
    h(Suspense, { fallback: null }, h(Late)),
    h(Pour, { from: beaker, to: flask, ref: stream })));
  await frames(renderer, 0.5);
  assert.equal(stream.current, null);
  assert.equal(beaker.current!.volume, 150);
  await act(async () => (arrive(), await waiting));
  await frames(renderer, 1);
  assert.ok(flask.current!.volume > 0);
});

test("useVessel renders only when what it reads changes", async () => {
  const ref = createRef<ComponentRef<typeof Beaker>>();
  const seen: (number | undefined)[] = [];
  const Reading = () => {
    seen.push(useVessel(ref, (beaker) => Math.round(beaker.volume)));
    return null;
  };
  const renderer = await ReactThreeTestRenderer.create(h(Fragment, null, h(Reading), h(Beaker, { ref, volume: 100 })));
  const wait = () => act(() => new Promise((done) => setTimeout(done, 350)));
  await wait();
  assert.deepEqual(seen, [undefined, 100]);
  ref.current!.volume = 60.2;
  await wait();
  assert.deepEqual(seen, [undefined, 100, 60]);
  await renderer.unmount();
});

test("the core entry never reaches React", () => {
  const seen = new Set<string>(), queue = [new URL("../src/index.ts", import.meta.url).href];
  for (const file of queue) {
    for (const [, from] of readFileSync(new URL(file), "utf8").matchAll(/from "([^"]+)"/g)) {
      if (!from.startsWith(".")) seen.add(from);
      else if (!queue.includes(new URL(from, file).href)) queue.push(new URL(from, file).href);
    }
  }
  assert.ok(seen.has("three"));
  assert.deepEqual([...seen].filter((name) => /react/.test(name)), []);
});

test("every item of the kit has a component", () => {
  const items = Object.entries(kit).filter(([, item]) => typeof item === "function" && item.prototype instanceof Object3D).map(([name]) => name);
  assert.ok(items.length >= 27, `${items.length} items`);
  // Hands is no item. It works on the camera and the canvas, and has no component yet.
  assert.deepEqual(items.filter((name) => !(name in components)), ["Hands"]);
});

test("the vessel says when a drop lands and when the last of its liquid leaves", async () => {
  const burette = createRef<ComponentRef<typeof Burette>>(), flask = createRef<ComponentRef<typeof ConicalFlask>>();
  let drops = 0, emptied = 0;
  const renderer = await render(h(Fragment, null,
    h(Burette, { ref: burette, volume: 0.2, open: 0.05, position: [0, 0.16, 0], onEmpty: () => emptied++ }),
    h(ConicalFlask, { ref: flask }),
    h(Pour, { from: burette, to: flask, onDrop: ({ volume }) => (drops += volume) })));
  await frames(renderer, 8);
  assert.equal(emptied, 1);
  assert.ok(Math.abs(drops - flask.current!.volume) < 1e-9 && drops > 0, `${drops} dropped`);
});

test("Held puts items in the gear around it, and lets them go again", async () => {
  const stand = createRef<ComponentRef<typeof Stand>>(), burette = createRef<ComponentRef<typeof Burette>>();
  const flask = createRef<ComponentRef<typeof ConicalFlask>>(), tube = createRef<ComponentRef<typeof TestTube>>();
  const scene = (held: boolean, height = 0.16) => h(Fragment, null,
    h(Stand, { ref: stand },
      held && h(Held, { at: height }, h(Burette, { ref: burette })),
      h(Held, null, h(ConicalFlask, { ref: flask }))),
    h(TestTubeRack, null, h(Held, { at: 2 }, h(TestTube, { ref: tube }))));
  const renderer = await render(scene(true));
  const at = (object: Object3D) => object.getWorldPosition(new Vector3()).toArray().map((v) => Math.round(v * 1000) / 1000);
  assert.deepEqual(at(burette.current!), [0, 0.16, 0]);
  assert.deepEqual(at(flask.current!), [0, stand.current!.top, 0]);
  assert.ok(tube.current!.getWorldPosition(new Vector3()).x < 0);
  await update(renderer, scene(true, 0.2));
  assert.deepEqual(at(burette.current!), [0, 0.2, 0]);
  const inStand = stand.current!.children.length, glass = burette.current!.getObjectByProperty("type", "Mesh")!;
  await update(renderer, scene(false));
  // The clamp is gone, and nothing is left of what it held.
  assert.equal(stand.current!.children.length, inStand - 1);
  assert.equal(stand.current!.getObjectsByProperty("type", "Mesh").includes(glass), false);
});

test("effects wait for their vessel and then move by themselves", async () => {
  const flask = createRef<ComponentRef<typeof RoundBottomFlask>>(), bubbles = createRef<ComponentRef<typeof Bubbles>>();
  const steam = createRef<ComponentRef<typeof Steam>>(), flame = createRef<kit.Flame>(), plate = createRef<ComponentRef<typeof Hotplate>>();
  const scene = (heated: boolean) => h(Fragment, null,
    h(Bubbles, { ref: bubbles, vessel: flask, rate: 1 }),
    h(Steam, { ref: steam, vessel: flask, rate: 1 }),
    h(Flame, { ref: flame, roof: heated ? flask : 0.2 }),
    h(Hotplate, { ref: plate, stir: 0.3 }, h(Held, null, h(Beaker, { volume: 100 }))),
    h(RoundBottomFlask, { ref: flask, volume: 130, position: [0, 0.2, 0] }));
  const renderer = await render(scene(true));
  const bar = plate.current!.getObjectByName("stirring bar")!, still = bar.rotation.y;
  await frames(renderer, 1);
  assert.ok(bubbles.current!.visible && steam.current!.visible);
  assert.equal(flame.current!.roof, flask.current);
  assert.notEqual(bar.rotation.y, still);
  await update(renderer, scene(false));
  assert.equal(flame.current!.roof, 0.2);
});

test("a Shade follows equipment as well as vessels", async () => {
  const stand = createRef<ComponentRef<typeof Stand>>(), shade = createRef<ComponentRef<typeof Shade>>();
  const renderer = await render(h(Fragment, null, h(Shade, { vessel: stand, ref: shade }), h(Stand, { ref: stand })));
  await frames(renderer, 0.1);
  assert.ok(shade.current instanceof kit.Shade);
});

test("a Plume takes the colour of the vessel it is poured from, or its own", async () => {
  const flask = createRef<ComponentRef<typeof ConicalFlask>>(), beaker = createRef<ComponentRef<typeof Beaker>>();
  const poured = createRef<kit.Plume>(), plain = createRef<kit.Plume>();
  const renderer = await render(h(Fragment, null,
    h(Beaker, { ref: beaker, color: "crimson" }),
    h(ConicalFlask, { ref: flask }),
    h(Plume, { ref: poured, vessel: flask, from: beaker }),
    h(Plume, { ref: plain, vessel: flask, color: "teal" })));
  await frames(renderer, 0.2);
  assert.equal(poured.current!.color, beaker.current!.color);
  assert.equal(plain.current!.color.getHexString(), "008080");
});
