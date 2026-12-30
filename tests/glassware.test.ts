import assert from "node:assert/strict";
import { test } from "node:test";
import { LatheGeometry, Mesh, Vector3, type BufferGeometry, type MeshStandardMaterial } from "three";
import {
  Beaker, Burette, ConicalFlask, Dropper, Funnel, MeasuringCylinder, PetriDish, Pipette, ReagentBottle, RoundBottomFlask, SeparatingFunnel, TestTube, VolumetricFlask, WatchGlass,
  type Profile,
} from "../src/index.ts";
import { reshaped, turned } from "../src/shapes.ts";

const items = () => [
  ...([50, 100, 150, 250, 400, 600, 1000] as const).map((size) => new Beaker(size)),
  ...([50, 100, 250, 500, 1000] as const).map((size) => new ConicalFlask(size)),
  ...([20, 70, 100] as const).map((size) => new TestTube(size)),
  ...([25, 50, 100, 250, 500, 1000] as const).map((size) => new MeasuringCylinder(size)),
  ...([50, 100, 250, 500, 1000] as const).map((size) => new VolumetricFlask(size)),
  ...([50, 100, 250, 500, 1000, 2000] as const).map((size) => new RoundBottomFlask(size)),
  ...([100, 250, 500] as const).map((size) => new SeparatingFunnel(size)),
  ...([100, 250, 500] as const).map((size) => new ReagentBottle(size)),
  new Burette(), new Pipette(), new Dropper(),
];
type Item = ReturnType<typeof items>[number];
const named = (item: Item) => `${item.constructor.name} ${item.size}`;

function meshes(item: Item) {
  const found: Mesh<BufferGeometry, MeshStandardMaterial>[] = [];
  item.traverse((part) => { if (part instanceof Mesh) found.push(part); });
  return found;
}
// The marks come after letters on other parts.
const print = (item: Item) => meshes(item).filter(({ geometry }) => geometry.hasAttribute("ink")).at(-2);

/** Heights of all printed lines, read back from the shape that is drawn, lowest first. */
function lines(item: Item) {
  const { position, ink } = print(item)!.geometry.attributes, heights: number[] = [];
  // Letters have a size in z. A line's y is the distance from its middle.
  for (let i = 0; i < ink.count; i++) if (!ink.getZ(i)) heights.push(position.getY(i) - ink.getY(i));
  return heights.sort((a, b) => a - b).filter((height, i) => !i || height - heights[i - 1] > 1e-5);
}

function agrees(item: Item, volumes: number[]) {
  const heights = lines(item);
  assert.equal(heights.length, volumes.length, named(item));
  volumes.forEach((volume, i) => {
    item.volume = volume;
    assert.ok(Math.abs(item.level - heights[i]) < 2e-6, `${named(item)} at ${volume}`);
  });
}
const every = (step: number, from: number, to: number) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);

test("every item can be made and cloned without a message from Three.js", (t) => {
  const said = [t.mock.method(console, "error", () => {}), t.mock.method(console, "warn", () => {})];
  for (const item of [...items(), new Funnel(), new WatchGlass(), new PetriDish()]) item.clone();
  assert.deepEqual(said.flatMap(({ mock }) => mock.calls.map((call) => call.arguments.join(" "))), []);
});

test("every item holds what it is sold as", () => {
  for (const item of items()) assert.ok(item.capacity >= item.size, `${named(item)} holds ${item.capacity}`);
});

test("liquid settles exactly at the printed marks", () => {
  agrees(new Beaker(), [50, 100, 150, 200]);
  agrees(new Beaker(1000), every(100, 100, 800));
  agrees(new ConicalFlask(), [50, 100, 150, 200]);
  agrees(new MeasuringCylinder(), every(1, 10, 100));
  agrees(new MeasuringCylinder(25), every(0.5, 2.5, 25));
  agrees(new MeasuringCylinder(1000), every(10, 100, 1000));
  const burette = new Burette(), heights = lines(burette).reverse();
  assert.equal(heights.length, 501);
  for (const i of [0, 1, 137, 250, 500]) {
    burette.reading = i / 10;
    assert.ok(Math.abs(burette.level - heights[i]) < 2e-6, `burette at ${i / 10}`);
  }
  const pipette = new Pipette();
  pipette.volume = 25;
  assert.ok(lines(pipette).some((height) => Math.abs(height - pipette.level) < 2e-6));
});

test("measuring cylinders keep to the sizes of ISO 4788", () => {
  // Shortest scale, greatest height and shortest way from the top line to the rim, in mm.
  const limits = { 25: [85, 170, 25], 50: [110, 200, 30], 100: [145, 260, 35], 250: [200, 335, 40], 500: [250, 390, 45], 1000: [310, 470, 50] };
  for (const [size, [scale, height, gap]] of Object.entries(limits)) {
    const item = new MeasuringCylinder(Number(size) as 100), floor = item.level, top = lines(item).at(-1)!, rim = item.outlet.y;
    assert.ok((top - floor) * 1000 >= scale && rim * 1000 <= height && (rim - top) * 1000 >= gap, named(item));
  }
});

test("a volumetric flask holds its size at the ring, well inside the neck", () => {
  for (const size of [50, 100, 250, 500, 1000] as const) {
    const flask = new VolumetricFlask(size), { inside } = flask as unknown as { inside: Profile };
    agrees(flask, [size]);
    // ISO 1042 keeps the ring 10 mm, or 15 mm from 500 mL on, away from where the neck changes.
    const [ring] = lines(flask), neck = Math.min(...inside.filter(([, y]) => Math.abs(y - ring) < 0.05).map(([r]) => r)), room = size < 500 ? 0.01 : 0.015;
    for (const [r, y] of inside) if (Math.abs(y - ring) < room) assert.ok(Math.abs(r - neck) < 1e-5, named(flask));
  }
});

test("a stopper keeps the liquid in, and clones keep the stopper", () => {
  const flask = new VolumetricFlask();
  flask.volume = 100;
  flask.rotation.z = Math.PI / 2;
  assert.ok(flask.outflow > 0);
  flask.closed = true;
  assert.equal(flask.outflow, 0);
  assert.equal(flask.clone().closed, true);
  assert.equal(new ReagentBottle().closed, true);
});

test("nothing gets past a stopper or a lid", () => {
  for (const item of [new VolumetricFlask(), new ReagentBottle(), new SeparatingFunnel(), new PetriDish()]) {
    const above = item.getMouth(new Vector3()).add(new Vector3(0, 0.05, 0));
    item.closed = false;
    assert.equal(item.catches(above), true, item.constructor.name);
    item.closed = true;
    assert.equal(item.catches(above), false, item.constructor.name);
  }
});

test("dishes hold what their size gives", () => {
  assert.ok(new PetriDish().capacity > 100 && new PetriDish().capacity < 125);
  // A ball's cap 80 mm wide and 10.7 mm deep holds 27.6 mL, less the glass.
  assert.ok(new WatchGlass().capacity > 22 && new WatchGlass().capacity < 27.6);
});

test("curves in the glass never fold back on themselves", () => {
  for (const item of [...items(), new Funnel(35), new Funnel(), new PetriDish(), ...([60, 80, 100] as const).map((size) => new WatchGlass(size))]) {
    const { wall = [] } = item as unknown as { wall?: Profile };
    const turned = meshes(item).flatMap(({ geometry, material }) => (geometry instanceof LatheGeometry && material.defines?.TRACED === undefined ? [geometry.parameters.points.map(({ x, y }) => [x, y])] : []));
    for (const line of [wall, ...turned]) for (let i = 2; i < line.length; i++) {
      const [[a, b], [c, d], [e, f]] = [line[i - 2], line[i - 1], line[i]];
      const turn = Math.abs(Math.atan2((c - a) * (f - d) - (d - b) * (e - c), (c - a) * (e - c) + (d - b) * (f - d)));
      assert.ok(turn < 2.2, `${named(item)} turns by ${turn} at ${c}, ${d}`);
    }
  }
});

test("equal items share their shapes, and freeing one leaves the other whole", () => {
  const one = new MeasuringCylinder(), other = new MeasuringCylinder(), shapes = new Set(meshes(one).map(({ geometry }) => geometry));
  const own = meshes(other).filter(({ geometry }) => !shapes.has(geometry));
  // Only the bent lip and the liquid belong to one vessel by itself.
  assert.ok(new Set(own.map(({ geometry }) => geometry)).size <= 2);
  one.dispose();
  for (const { geometry } of meshes(other)) assert.ok(geometry.index!.count && geometry.getAttribute("position").count);
});

test("the marks of each item have their own colour", () => {
  const one = new Beaker(), other = new Beaker();
  one.marks.set("red");
  const copy = one.clone();
  assert.equal(print(one)!.material.color.getHexString(), "ff0000");
  assert.equal(print(copy)!.material.color.getHexString(), "ff0000");
  assert.notEqual(print(other)!.material.color.getHexString(), "ff0000");
  copy.marks.set("lime");
  assert.equal(print(one)!.material.color.getHexString(), "ff0000");
});

test("extra rings along a straight wall do not change how it reflects", () => {
  const facing = (profile: Profile) => new Vector3().fromBufferAttribute(turned(profile).attributes.normal, profile.length - 2);
  const whole = facing([[0.03, 0], [0.03, 0.05], [0.032, 0.06]]), cut = facing([[0.03, 0], [0.03, 0.02], [0.03, 0.0499], [0.03, 0.05], [0.032, 0.06]]);
  assert.ok(whole.angleTo(cut) < 1e-6, `${whole.angleTo(cut)} apart`);
});

test("a wall that is bent faces the way it was bent", () => {
  const { position, normal } = reshaped([[0.03, 0], [0.03, 0.01], [0.03, 0.05]], (point) => { point.x *= 2; }).attributes;
  for (let i = 0; i < normal.count; i++) {
    const oval = new Vector3(position.getX(i) / 4, 0, position.getZ(i));
    assert.ok(oval.angleTo(new Vector3().fromBufferAttribute(normal, i)) < 1e-3);
  }
});

test("squeezing a dropper presses its bulb and leaves the collar round the glass alone", () => {
  const dropper = new Dropper(), teat = meshes(dropper).find(({ morphTargetInfluences }) => morphTargetInfluences)!;
  dropper.open = 0.5;
  assert.deepEqual(teat.morphTargetInfluences, [0.5]);
  const { position } = teat.geometry.attributes, [pressed] = teat.geometry.morphAttributes.position!, tube = 0.145;
  let narrowest = 1;
  for (let i = 0; i < position.count; i++) {
    const x = Math.abs(position.getX(i)), share = Math.abs(pressed.getX(i)) / x;
    if (position.getY(i) < tube + 0.002) assert.ok(Math.abs(pressed.getX(i) - position.getX(i)) < 1e-6);
    else if (x > 1e-3) narrowest = Math.min(narrowest, share);
  }
  assert.ok(narrowest < 0.5);
});
