import assert from "node:assert/strict";
import { test } from "node:test";
import { CylinderGeometry, Mesh, MeshBasicMaterial, OrthographicCamera, PerspectiveCamera, Scene, ShaderMaterial, Vector3, type Camera } from "three";
import { calm, Element } from "./page.ts";
import {
  Beaker, BunsenBurner, Burette, ConicalFlask, Dropper, Funnel, Hands, Hotplate, MeasuringCylinder, OpenVessel, PetriDish, Pipette, Pour, ReagentBottle, RoundBottomFlask,
  SeparatingFunnel, Stand, TestTube, TestTubeRack, Tripod, VolumetricFlask, WatchGlass, type HandsEvents, type Vessel,
} from "../src/index.ts";
import { Outline } from "../src/interaction/outline.ts";
import { Spring } from "../src/interaction/spring.ts";
import type { Gear } from "../src/gear/gear.ts";
import { GLASS } from "../src/materials.ts";

const near = (got: number, want: number, within: number) => assert.ok(Math.abs(got - want) <= within, `${got} is not ${want}`);

/** A beaker with 150 cm³ to the right of a flask, seen a little from above, with a mouse and fingers to handle them. */
function lab({ camera = new PerspectiveCamera(30, 1.6, 0.01, 10) as Camera, height = 15, others = [] as Vessel[] } = {}) {
  const beaker = new Beaker(), flask = new ConicalFlask(), canvas = new Element();
  beaker.name = "Beaker";
  flask.name = "Flask";
  beaker.position.x = 0.1;
  beaker.volume = 150;
  flask.position.x = -0.05;
  canvas.box = [40, 100, 800, 500];
  const up = (height * Math.PI) / 180, middle = new Vector3(0, 0.1, 0);
  camera.position.set(0, Math.sin(up), Math.cos(up)).add(middle);
  camera.lookAt(middle);
  camera.updateMatrixWorld();
  const vessels = [beaker, flask, ...others], hands = new Hands(camera, canvas as unknown as HTMLCanvasElement, vessels), heard: string[] = [];
  for (const type of ["grab", "aim", "pourstart", "pourend", "release"] as const satisfies (keyof HandsEvents)[]) hands.addEventListener(type, () => heard.push(type));

  const at = (x: number, y: number, z = 0): [number, number] => {
    const p = new Vector3(x, y, z).project(camera), [left, top, width, tall] = canvas.box;
    return [left + ((p.x + 1) / 2) * width, top + ((1 - p.y) / 2) * tall];
  };
  /** Sends one pointer event and says whether anything else on the canvas would see it. */
  const point = (type: string, [clientX, clientY]: [number, number], { id = 1, kind = "mouse", buttons = 1, button = 0 } = {}) => {
    let seen = false;
    const other = () => { seen = true; };
    canvas.addEventListener(type, other);
    canvas.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { pointerId: id, pointerType: kind, clientX, clientY, button, buttons }));
    canvas.removeEventListener(type, other);
    return seen;
  };
  const run = (seconds: number) => { for (let i = 0; i < seconds * 60; i++) hands.update(1 / 60); };
  /** Drags in small steps, one frame each. */
  const drag = (from: [number, number], to: [number, number], options = {}) => {
    for (let i = 1; i <= 30; i++) {
      point("pointermove", [from[0] + ((to[0] - from[0]) * i) / 30, from[1] + ((to[1] - from[1]) * i) / 30], options);
      hands.update(1 / 60);
    }
  };
  /** Brings the beaker over the flask, ready to pour, and returns where the pointer is. */
  const bring = (options = {}) => {
    const from = at(0.1, 0.04, 0.03), to = at(0.02, 0.14);
    point("pointerdown", from, options);
    drag(from, to, options);
    run(0.6);
    return to;
  };
  return { beaker, flask, canvas, hands, heard, at, point, run, drag, bring };
}

const tiltOf = (vessel: Vessel) => new Vector3(0, 1, 0).applyQuaternion(vessel.quaternion).angleTo(new Vector3(0, 1, 0));
const above = ([x, y]: [number, number], pixels: number): [number, number] => [x, y - pixels];

test("a spring from rest arrives without going past, in steps of any length", () => {
  const fine = new Spring(0), coarse = new Spring(0);
  for (let i = 0; i < 120; i++) {
    fine.toward(1, 20, 1 / 120);
    assert.ok(fine.value <= 1);
  }
  for (let i = 0; i < 10; i++) coarse.toward(1, 20, 0.1);
  near(fine.value, 1, 1e-6);
  near(coarse.value, fine.value, 1e-9);
});

test("the outline of a vessel is measured from its glass", () => {
  const jar = new OpenVessel([[0, 0.002], [0.04, 0.002], [0.01, 0.1]], [[0, 0], [0.042, 0], [0.012, 0.1], [0.01, 0.1], [0.04, 0.002], [0, 0.002]]);
  const beaker = new Outline(new Beaker()), stopper = new Mesh(new CylinderGeometry(0, 0.01, 0.02), new MeshBasicMaterial());
  stopper.position.y = 0.11;
  jar.volume = jar.capacity;
  const open = new Outline(jar);
  near(open.width, 0.042, 1e-4);
  near(open.mouth, 0.01, 2e-3);
  near(open.top, 0.1, 1e-6);
  assert.ok(beaker.spacing(open, 0.08) < beaker.spacing(open, 0) - 0.02, "closer beside the neck than on the bench");
  assert.equal(beaker.spacing(open, 0.11), 0);
  jar.add(stopper);
  near(new Outline(jar).top, 0.12, 1e-6);
  stopper.visible = false;
  near(new Outline(jar).top, 0.1, 1e-6);
});

test("a vessel that is taken lifts off the bench, follows and stands on the bench again", () => {
  const { beaker, heard, at, point, run, drag } = lab(), from = at(0.1, 0.04, 0.03), to = at(0.2, 0.09, 0.03);
  point("pointerdown", from);
  run(0.5);
  near(beaker.position.x, 0.1, 1e-3);
  near(beaker.position.y, 0.012, 1e-3);
  drag(from, to);
  run(0.5);
  near(beaker.position.x, 0.2, 5e-3);
  near(beaker.position.y, 0.062, 5e-3);
  point("pointerup", to, { buttons: 0 });
  run(1);
  assert.equal(beaker.position.y, 0);
  near(tiltOf(beaker), 0, 1e-9);
  near(beaker.position.x, 0.2, 5e-3);
  assert.deepEqual(heard, ["grab", "release"]);
});

test("nothing jumps: it speeds up and slows down between frames", () => {
  const { beaker, at, point, hands } = lab(), last = beaker.position.clone(), speeds: number[] = [];
  point("pointerdown", at(0.1, 0.04, 0.03));
  point("pointermove", at(0.25, 0.1, 0.03));
  for (let i = 0; i < 60; i++) {
    hands.update(1 / 60);
    speeds.push(beaker.position.distanceTo(last) * 60);
    last.copy(beaker.position);
  }
  assert.ok(speeds[0] < Math.max(...speeds) * 0.7, `${speeds[0]} at first, ${Math.max(...speeds)} at most`);
  assert.ok(speeds[59] < 0.01);
});

test("one drag brings the lip over the mouth, pours, stops and pours again", () => {
  const { beaker, flask, heard, point, run, drag, bring, hands } = lab(), here = bring();
  assert.equal(beaker.volume, 150);
  near(tiltOf(beaker), 0, 1e-3);

  drag(here, above(here, 30));
  run(0.5);
  assert.ok(tiltOf(beaker) > 0.4 && beaker.volume === 150, "the liquid is at the lip and nothing has left");
  const lip = beaker.outlet, mouth = new Outline(flask);
  assert.ok(Math.hypot(lip.x + 0.05, lip.z) < mouth.mouth && lip.y > mouth.top && lip.y < mouth.top + 0.02, `lip at ${lip.toArray()}`);
  drag(above(here, 30), above(here, 90));
  run(1);
  const poured = flask.volume;
  assert.ok(poured > 2 && beaker.outflow > 0.4, "a stream");
  drag(above(here, 90), above(here, 30));
  run(0.5);
  const stopped = flask.volume;
  run(1);
  assert.equal(flask.volume, stopped);
  drag(above(here, 30), above(here, 120));
  run(1);
  assert.ok(flask.volume > stopped + 5);
  point("pointerup", above(here, 120), { buttons: 0 });
  run(1.5);
  assert.equal(beaker.position.y, 0);
  near(beaker.volume + flask.volume, 150, 1e-6);
  assert.deepEqual(heard, ["grab", "aim", "pourstart", "pourend", "pourstart", "release", "pourend"]);
  assert.ok(beaker.position.x - flask.position.x >= new Outline(beaker).spacing(mouth, 0), "it stands beside the flask");
  assert.ok(hands.canvas.style.cursor !== "grabbing");
});

test("the further the drag, the faster it pours, and a still hand keeps the flow", () => {
  const flows = [50, 75, 110].map((pixels) => {
    const { beaker, run, drag, bring } = lab(), here = bring();
    drag(here, above(here, pixels));
    run(1);
    const first = beaker.outflow;
    run(0.5);
    near(beaker.outflow, first, 0.1 * first + 0.1);
    return first;
  });
  assert.ok(flows[0] < 0.4 && flows[0] > 0 && flows[1] > flows[0] * 4 && flows[2] > flows[1] * 2, `${flows}`);
});

test("a hand that drifts sideways while it pours stays with the vessel below", () => {
  const next = new ConicalFlask(), { beaker, run, drag, bring } = lab({ others: [next] });
  next.position.x = -0.14;
  const here = bring();
  drag(here, [here[0] - 140, here[1] - 110]);
  run(1);
  assert.ok(beaker.outflow > 1, `${beaker.outflow}`);
});

test("it works through an orthographic camera, from above and from the left", () => {
  const { beaker, flask, run, drag, bring } = lab({ camera: new OrthographicCamera(-0.32, 0.32, 0.2, -0.2, 0.01, 10), height: 55 }), here = bring();
  drag(here, above(here, 100));
  run(1);
  assert.ok(flask.volume > 5);
  assert.ok(beaker.outlet.y > flask.position.y + 0.1435);

  const left = lab();
  left.beaker.position.x = -0.2;
  const from = left.at(-0.2, 0.04, 0.03), to = left.at(-0.12, 0.14);
  left.point("pointerdown", from);
  left.drag(from, to);
  left.run(0.8);
  left.drag(to, above(to, 100));
  left.run(1);
  assert.ok(left.flask.volume > 5 && left.beaker.position.x < -0.05, "it stays on the side it came from");
});

test("in a crowd nothing goes through the bench or other glass, and everything finds a place to stand", () => {
  let seed = 3;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const others = [new Beaker(), new ConicalFlask()], { beaker, flask, at, point, hands } = lab({ height: 20, others });
  const items = [beaker, flask, ...others], shapes = items.map((item) => new Outline(item));
  items.forEach((item, i) => item.position.set(0.1 * i - 0.15, 0, (i % 2) * 0.03));
  let spilled = 0;
  hands.addEventListener("pourend", (event) => { spilled += event.spilled; });
  /** The deepest that any two of them stand in each other, in metres. */
  const overlap = () => Math.max(...items.flatMap((a, i) => items.slice(0, i).map((b, j) =>
    shapes[i].spacing(shapes[j], a.position.y - b.position.y) - Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z))));
  for (let round = 0; round < 60; round++) {
    const held = items[Math.floor(random() * 4)], { x, z } = held.position, hand = [x, 0.03, z];
    point("pointerdown", at(x, 0.03, z));
    for (let leg = 0; leg < 4; leg++) {
      const to = [random() * 0.5 - 0.25, random() * 0.25, random() * 0.2 - 0.1];
      for (let i = 0; i < 40; i++) {
        to.forEach((goal, k) => { hand[k] += Math.max(-0.025, Math.min(0.025, goal - hand[k])); });
        point("pointermove", at(hand[0], hand[1], hand[2]));
        hands.update(1 / 60);
        assert.ok(held.position.y >= 0);
        // Outlines are those of upright vessels.
        if (tiltOf(held) < 0.12) assert.ok(overlap() < 0.009, `round ${round}: ${overlap()}`);
      }
    }
    point("pointerup", [0, 0], { buttons: 0 });
    for (let i = 0; i < 120; i++) hands.update(1 / 60);
    assert.ok(items.every((item) => Math.abs(item.position.y) < 1e-9 && tiltOf(item) < 1e-9), `round ${round} rests`);
    assert.ok(overlap() <= 0, `round ${round}: ${overlap()} at rest`);
  }
  assert.ok(spilled < 0.2, `${spilled} cm³ spilled`);
  near(items.reduce((sum, item) => sum + item.volume, spilled), 150, 1e-6);
});

test("a full vessel does not spill when it is carried fast", () => {
  const { beaker, at, point, run, hands } = lab();
  const full = (beaker.volume = 0.98 * beaker.capacity);
  point("pointerdown", at(0.1, 0.04, 0.03));
  for (let i = 0; i < 60; i++) {
    point("pointermove", at(i % 20 < 10 ? 0.25 : 0.1, 0.05, 0.03));
    hands.update(1 / 60);
    assert.equal(beaker.outflow, 0);
  }
  run(1);
  assert.equal(beaker.volume, full);
});

test("camera controls and other listeners see only what does not touch a vessel", () => {
  const { at, point, heard } = lab(), empty = at(0.25, 0.25);
  assert.equal(point("pointerdown", at(0.1, 0.04, 0.03)), false);
  assert.equal(point("pointermove", at(0.12, 0.04, 0.03)), false);
  assert.equal(point("pointerdown", empty, { id: 2, kind: "touch" }), true);
  assert.equal(point("pointermove", empty, { id: 2, kind: "touch" }), true);
  assert.equal(point("pointerup", at(0.12, 0.04, 0.03), { buttons: 0 }) && heard.length, 2);
  assert.equal(point("pointerdown", at(0.1, 0.04, 0.03), { button: 2 }), true);
});

test("a finger may miss a little, a mouse may not", () => {
  for (const [kind, takes] of [["touch", true], ["mouse", false]] as const) {
    const { at, point, heard } = lab(), [x, y] = at(0.1 + 0.0322, 0.04);
    point("pointerdown", [x + 18, y], { kind });
    assert.equal(heard.length > 0, takes, kind);
  }
});

test("a page scrolls under a finger unless the finger holds something", () => {
  const { canvas, at, point } = lab(), touch = () => {
    const event = new Event("touchstart", { cancelable: true });
    canvas.dispatchEvent(event);
    return event.defaultPrevented;
  };
  assert.equal(touch(), false);
  point("pointerdown", at(0.1, 0.04, 0.03), { kind: "touch" });
  assert.equal(touch(), true);
});

test("losing the pointer in any way lets go once", () => {
  for (const end of ["pointerup", "pointercancel", "lostpointercapture", "missed"]) {
    const { beaker, at, point, run, heard } = lab(), from = at(0.1, 0.04, 0.03);
    point("pointerdown", from);
    run(0.2);
    // A button that came up outside the window shows as a move with no button.
    if (end === "missed") point("pointermove", from, { buttons: 0 });
    else {
      point(end, from);
      assert.deepEqual(heard, ["grab", "release"], end);
      point("lostpointercapture", from);
    }
    run(1);
    assert.deepEqual(heard, ["grab", "release"], end);
    assert.equal(beaker.position.y, 0);
  }
});

test("two fingers hold two vessels, and a second one on the same vessel does nothing", () => {
  const { beaker, flask, at, point, run, heard } = lab(), touch = (id: number) => ({ id, kind: "touch" });
  point("pointerdown", at(0.1, 0.04, 0.03), touch(1));
  assert.equal(point("pointerdown", at(0.1, 0.06, 0.03), touch(2)), false);
  point("pointerdown", at(-0.05, 0.03, 0.03), touch(3));
  point("pointermove", at(0.18, 0.04, 0.03), touch(1));
  point("pointermove", at(-0.15, 0.03, 0.03), touch(3));
  run(0.6);
  near(beaker.position.x, 0.18, 5e-3);
  near(flask.position.x, -0.15, 5e-3);
  point("pointerup", at(0.1, 0.06, 0.03), touch(2));
  assert.deepEqual(heard, ["grab", "grab"]);
  point("pointerup", at(0.18, 0.04, 0.03), touch(1));
  run(1);
  assert.equal(beaker.position.y, 0);
  assert.ok(flask.position.y > 0.01);
});

test("a tall vessel pours into a low one", () => {
  const tall = new OpenVessel([[0, 0.003], [0.013, 0.003], [0.013, 0.25]], [[0, 0], [0.015, 0], [0.015, 0.252], [0.013, 0.252], [0.013, 0.003], [0, 0.003]]);
  tall.position.x = 0.2;
  tall.volume = 80;
  const { beaker, flask, at, point, run, drag, heard } = lab({ others: [tall] }), from = at(0.2, 0.12, 0.015), to = at(0.14, 0.15);
  flask.position.x = -0.15;
  point("pointerdown", from);
  drag(from, to);
  run(0.8);
  assert.ok(heard.includes("aim"));
  drag(to, above(to, 100));
  run(1.5);
  assert.ok(beaker.volume > 155);
});

test("the cursor tells what the mouse can do", () => {
  const { beaker, canvas, at, point, run, drag, bring } = lab(), hover = (where: [number, number]) => {
    point("pointermove", where, { buttons: 0 });
    run(0.05);
    return canvas.style.cursor;
  };
  assert.equal(hover(at(0.25, 0.25)), "");
  assert.equal(hover(at(0.1, 0.04, 0.03)), "grab");
  const here = bring();
  assert.equal(canvas.style.cursor, "ns-resize");
  drag(here, at(0.2, 0.05));
  assert.equal(canvas.style.cursor, "grabbing");
  point("pointerup", at(0.2, 0.05), { buttons: 0 });
  run(1);
  assert.equal(hover(at(beaker.position.x, 0.04, 0.03)), "grab");
});

test("the highlight covers only the glass that is in sight", () => {
  const { beaker, hands, at, point, run } = lab(), stopper = beaker.children.find((part) => part instanceof Mesh && part.material === GLASS.back)!.clone();
  beaker.add(stopper);
  const lit = () => {
    let count = 0;
    hands.traverseVisible((part) => { if (part instanceof Mesh && part.material instanceof ShaderMaterial) count++; });
    return count;
  };
  point("pointermove", at(0.1, 0.04, 0.03), { buttons: 0 });
  run(0.2);
  assert.equal(lit(), 2);
  stopper.visible = false;
  run(0.1);
  assert.equal(lit(), 1);
  hands.vessels.splice(0, 1);
  run(0.1);
  assert.equal(lit(), 0);
  assert.equal(hands.canvas.style.cursor, "");
});

test("a vessel on its way down is no place to pour into", () => {
  const { flask, beaker, at, point, run } = lab(), touch = (id: number) => ({ id, kind: "touch" });
  point("pointerdown", at(0.1, 0.04, 0.03), touch(1));
  point("pointerdown", at(-0.05, 0.03, 0.03), touch(2));
  point("pointermove", at(0.1, 0.2, 0.03), touch(1));
  point("pointermove", at(-0.05, 0.13, 0.03), touch(2));
  run(0.6);
  point("pointerup", at(0.1, 0.2, 0.03), touch(1));
  point("pointermove", at(0.02, 0.2, 0.03), touch(2));
  run(0.2);
  assert.ok(beaker.position.y > 0.01);
  near(flask.position.x, 0.02, 5e-3);
});

test("dragging up opens a burette with fine control over the first drops, and it stays open", () => {
  const burette = new Burette(), { flask, at, point, run, drag } = lab({ others: [burette], camera: new PerspectiveCamera(60, 1.6, 0.01, 10) });
  burette.position.set(-0.05, 0.165, 0);
  burette.reading = 0;
  const tap = at(-0.05, 0.225);
  point("pointerdown", tap);
  assert.equal(burette.open, 0);
  drag(tap, above(tap, 25));
  assert.ok(burette.outflow > 0.02 && burette.outflow < 0.1, `${burette.outflow} cm³ per second after 25 pixels`);
  drag(above(tap, 25), above(tap, 150));
  assert.equal(burette.open, 1);
  drag(above(tap, 150), above(tap, 30));
  point("pointerup", above(tap, 30), { buttons: 0 });
  const { open } = burette, before = flask.volume;
  run(3);
  assert.ok(open > 0 && burette.open === open && flask.volume > before);
  // Taking hold of it again does not move it.
  point("pointerdown", tap);
  run(0.1);
  near(burette.open, open, 1e-9);
});

test("a filler drips when it is pressed, runs when it is pushed down and stops when it is let go", () => {
  const pipette = new Pipette(), { beaker, at, point, run, drag } = lab({ others: [pipette], camera: new PerspectiveCamera(60, 1.6, 0.01, 10) });
  pipette.position.set(0.1, 0.1, 0);
  pipette.volume = 25;
  const filler = at(0.1, 0.545), before = beaker.volume;
  point("pointerdown", filler);
  run(2);
  assert.ok(beaker.volume > before && beaker.volume < before + 0.5);
  drag(filler, above(filler, -100));
  assert.ok(pipette.outflow > 1);
  point("pointerup", above(filler, -100), { buttons: 0 });
  assert.equal(pipette.open, 0);
});

test("a tap pours into whatever stands under it, and on to the bench when nothing does", () => {
  const burette = new Burette(), { beaker, flask, hands, run } = lab({ others: [burette] }), ends: HandsEvents["pourend"][] = [];
  hands.addEventListener("pourend", (event) => ends.push(event));
  burette.position.set(-0.05, 0.165, 0);
  burette.reading = 0;
  const all = burette.volume + flask.volume + beaker.volume;
  burette.open = 1;
  run(1);
  const caught = flask.volume;
  assert.ok(caught > 2 && caught < 3.1);
  flask.position.x = -0.2;
  const left = burette.volume;
  run(1);
  assert.ok(burette.volume < left - 2, "it runs on");
  beaker.position.x = -0.05;
  run(1);
  burette.open = 0;
  run(1);
  assert.ok(beaker.volume > 152);
  near(flask.volume, caught, 0.3);
  assert.deepEqual(ends.map(({ to }) => to?.name), ["Flask", undefined, "Beaker"]);
  assert.ok(ends[1].spilled > 2);
  near(burette.volume + flask.volume + beaker.volume + ends.reduce((sum, { spilled }) => sum + spilled, 0), all, 1e-6);
});

test("a dropper and a separating funnel work like the pipette and the burette", () => {
  const dropper = new Dropper(), funnel = new SeparatingFunnel(), { beaker, flask, at, point, run, drag } = lab({ others: [dropper, funnel], camera: new PerspectiveCamera(60, 1.6, 0.01, 10) });
  dropper.position.set(0.1, 0.1, 0);
  funnel.position.set(-0.05, 0.24, 0);
  dropper.volume = 2;
  funnel.volume = 100;
  const teat = at(0.1, 0.1 + new Outline(dropper).top - 0.015), tap = at(-0.05, 0.24);
  point("pointerdown", teat);
  drag(teat, above(teat, -60));
  assert.ok(dropper.open > 0.1);
  point("pointerup", above(teat, -60), { buttons: 0 });
  assert.equal(dropper.open, 0);
  point("pointerdown", tap);
  drag(tap, above(tap, 90));
  point("pointerup", above(tap, 90), { buttons: 0 });
  run(1);
  assert.ok(funnel.open > 0.1 && flask.volume > 0.5 && beaker.volume > 150);
});

test("liquid goes through a funnel into the flask that it stands in", () => {
  const funnel = new Funnel(), { beaker, flask, hands, at, point, run, drag, heard } = lab({ others: [funnel] }), targets: string[] = [];
  hands.addEventListener("aim", ({ below }) => targets.push(below.name));
  funnel.name = "Funnel";
  funnel.position.set(-0.05, 0.09, 0);
  point("pointerdown", at(-0.05, 0.2));
  assert.deepEqual(heard, [], "there is nothing to turn or to carry");
  const from = at(0.1, 0.04, 0.03), here = at(0.02, 0.08);
  point("pointerdown", from);
  drag(from, here);
  run(0.6);
  assert.deepEqual(targets, ["Funnel"], "even when the mouth of the flask is nearer");
  drag(here, above(here, 100));
  run(2);
  point("pointerup", above(here, 100), { buttons: 0 });
  run(3);
  assert.ok(flask.volume > 10);
  near(beaker.volume + funnel.volume + flask.volume, 150, 1e-6);
});

test("no vessel loses a drop over any other, however fast the hand tips", () => {
  // The sources are flat, tall, wide, small and narrow at the neck.
  const targets = [Beaker, ConicalFlask, MeasuringCylinder, PetriDish, ReagentBottle, RoundBottomFlask, TestTube, VolumetricFlask, WatchGlass, SeparatingFunnel, Funnel];
  for (const [i, From] of [PetriDish, MeasuringCylinder, Beaker, TestTube, VolumetricFlask].entries()) for (const [j, To] of targets.entries()) {
    const from = new From(), to = new To(), name = `${From.name} into ${To.name}`;
    const { beaker, flask, hands, at, point, run, drag } = lab({ others: [from, to] }), mine = new Outline(from), other = new Outline(to), ends: HandsEvents["pourend"][] = [];
    hands.vessels.splice(0, 2);
    hands.remove(beaker, flask);
    hands.addEventListener("pourend", (event) => ends.push(event));
    from.position.set(0.13, -mine.bottom, 0);
    to.position.set(-0.05, To === SeparatingFunnel ? 0 : -other.bottom, 0);
    if (to instanceof Funnel) to.open = 0;
    from.volume = Math.min(from.capacity, to.capacity) * 0.6;
    const all = from.volume, start = at(0.13, (mine.top - mine.bottom) / 2), here = at(-0.03, Math.max(0, to.position.y + other.top - (mine.top - mine.bottom) / 2) + 0.03);
    point("pointerdown", start);
    drag(start, here);
    run(0.5);
    // Half of the pairs in half a second, the others in three frames.
    const frames = (i + j) % 2 ? 30 : 3;
    for (let frame = 1; frame <= frames; frame++) {
      point("pointermove", above(here, (150 * frame) / frames));
      run(1 / 60);
    }
    run(0.8);
    assert.ok(from.outflow < 44 * Math.min(1, new Outline(to).mouth / 0.015) ** 2, `${name}: ${from.outflow} cm³ per second is too much for that mouth`);
    point("pointerup", here, { buttons: 0 });
    run(1.3);
    const { spilled } = ends[0] ?? {};
    assert.ok(to.volume > 0.1 || from.volume === 0, `${name}: ${to.volume}`);
    assert.equal(spilled, 0, name);
    near(from.volume + to.volume, all, 1e-6);
  }
});

test("stoppers come out to pour and go back in", () => {
  const bottle = new ReagentBottle(), { flask, at, point, run, drag } = lab({ others: [bottle] });
  bottle.position.x = 0.25;
  bottle.volume = 100;
  const start = at(0.25, 0.05, 0.03), up = at(0.25, 0.12), over = at(-0.02, 0.17);
  point("pointerdown", start);
  drag(start, up);
  assert.ok(bottle.closed, "carrying it does not open it");
  drag(up, over);
  run(0.8);
  assert.ok(!bottle.closed);
  drag(over, above(over, 100));
  run(1);
  point("pointerup", above(over, 100), { buttons: 0 });
  run(2);
  assert.ok(bottle.closed && flask.volume > 5);
});

test("the end of the move that brings a vessel there does not pour", () => {
  const { beaker, at, point, run, drag, heard } = lab(), from = at(0.1, 0.04, 0.03), to = at(0.0, 0.3);
  point("pointerdown", from);
  drag(from, at(0.02, 0.12));
  drag(at(0.02, 0.12), to);
  run(1);
  assert.ok(heard.includes("aim"));
  near(tiltOf(beaker), 0, 1e-3);
  // A short pause is enough, and going down first does not cost any of the way up.
  drag(to, above(to, -60));
  drag(above(to, -60), above(to, 40));
  run(0.5);
  assert.ok(beaker.volume < 150);
});

test("the keyboard picks up, carries, pours and puts down, and says so", () => {
  const { beaker, flask, hands, canvas, run } = lab();
  run(0.1);
  let layer!: Element;
  canvas.after = (next) => { layer = next; next.previousSibling = canvas; };
  const fresh = new Hands(hands.camera, hands.canvas, hands.vessels);
  hands.dispose();
  const go = (seconds: number) => { for (let i = 0; i < seconds * 60; i++) fresh.update(1 / 60); };
  go(0.1);
  const [speech, button] = layer.children, says = () => speech.textContent;
  const press = (key: string, times = 1, repeat = false) => {
    for (let i = 0; i < times; i++) {
      layer.dispatchEvent(Object.assign(new Event("keydown", { cancelable: true }), { key, repeat }));
      go(0.1);
    }
  };
  assert.equal(button.getAttribute("aria-label"), "Beaker, 150 mL");
  button.onfocus!();
  button.onclick!();
  assert.equal(says(), "Beaker, 150 mL, picked up");
  // Holding the key down stops at the flask instead of going past it.
  press("ArrowLeft", 20, true);
  go(0.5);
  assert.equal(says(), "Beaker over Flask. Arrow up pours");
  press("ArrowUp", 10);
  assert.equal(says(), "Beaker, 150 mL, pouring into Flask");
  // The frame of the button goes along when the glass tips.
  const middle = new Vector3(0, 0.05, 0).applyMatrix4(beaker.matrixWorld).project(hands.camera), { left, top, width, height } = button.style;
  near(parseFloat(left) + parseFloat(width) / 2, 50 + 50 * middle.x, 2);
  near(parseFloat(top) + parseFloat(height) / 2, 50 - 50 * middle.y, 2);
  go(3);
  assert.match(says(), /^Flask, \d+ mL$/);
  press("ArrowDown", 6);
  go(0.5);
  assert.match(says(), /^Poured [\d.]+ mL\. Flask, \d+ mL$/);
  button.onclick!();
  go(1);
  assert.equal(says(), "Beaker put down");
  assert.equal(beaker.position.y, 0);
  near(beaker.volume + flask.volume, 150, 1e-6);
  // Escape puts it down as well. With nothing in the hand it is left to the page.
  button.onclick!();
  go(0.5);
  const escape = () => Object.assign(new Event("keydown", { cancelable: true, bubbles: true }), { key: "Escape" });
  assert.equal(layer.dispatchEvent(escape()), false);
  go(1);
  assert.equal(says(), "Beaker put down");
  assert.equal(beaker.position.y, 0);
  assert.equal(layer.dispatchEvent(escape()), true);
});

test("a page can say more about a vessel, and a change is read out", () => {
  const burette = new Burette(), { flask, hands, canvas } = lab({ others: [burette] });
  let layer!: Element;
  canvas.after = (next) => { layer = next; next.previousSibling = canvas; };
  const fresh = new Hands(hands.camera, hands.canvas, hands.vessels);
  hands.dispose();
  burette.name = "Burette";
  let colour = "clear";
  fresh.describe = (vessel) => (vessel === flask ? colour : "");
  fresh.update(1 / 60);
  const [speech, , below, tap] = layer.children;
  assert.equal(below.getAttribute("aria-label"), "Flask, 0 mL, clear");
  assert.equal(speech.textContent, "");
  colour = "pink";
  fresh.update(1 / 60);
  assert.equal(speech.textContent, "Flask, pink");
  // The scale ends at 50 mL, so an empty burette has no reading.
  assert.equal(tap.getAttribute("aria-label"), "Burette, reads below 50 mL");
  burette.reading = 12.5;
  fresh.update(1 / 60);
  assert.equal(tap.getAttribute("aria-label"), "Burette, reads 12.5 mL");
});

test("less motion means no lean and a quicker arrival", () => {
  calm.matches = true;
  const { beaker, at, point, hands } = lab();
  point("pointerdown", at(0.1, 0.04, 0.03));
  point("pointermove", at(0.25, 0.04, 0.03));
  for (let i = 0; i < 12; i++) {
    hands.update(1 / 60);
    near(tiltOf(beaker), 0, 1e-9);
  }
  near(beaker.position.x, 0.25, 5e-3);
  calm.matches = false;
});

test("dispose lets go and stops listening", () => {
  const { hands, canvas, at, point, heard } = lab();
  point("pointerdown", at(0.1, 0.04, 0.03));
  hands.dispose();
  assert.equal(hands.children.length, 0);
  assert.equal(canvas.style.cursor, "");
  point("pointerdown", at(-0.05, 0.03, 0.03));
  assert.deepEqual(heard, ["grab", "release"]);
});

test("a reset lets go, takes away what is in the air and puts the stopper back", () => {
  const bottle = new ReagentBottle(), { hands, beaker, flask, at, run, drag, point, heard } = lab({ others: [bottle] });
  bottle.position.x = 0.25;
  bottle.volume = 100;
  const start = at(0.25, 0.05, 0.03), over = at(-0.02, 0.17);
  point("pointerdown", start);
  drag(start, over);
  run(0.8);
  drag(over, above(over, 100));
  run(0.3);
  hands.take(beaker);
  const pours = hands.children.filter((child) => child instanceof Pour);
  assert.ok(pours.some((pour) => pour.inFlight > 0) && !bottle.closed);
  hands.reset();
  assert.ok(pours.every((pour) => !pour.inFlight && !pour.spilled));
  assert.ok(bottle.closed);
  assert.deepEqual(heard.slice(-3).sort(), ["pourend", "release", "release"]);
  // The page puts everything back, and nothing pulls on it any more.
  for (const [vessel, x] of [[bottle, 0.25], [beaker, 0.1], [flask, -0.05]] as const) {
    vessel.position.set(x, 0, 0);
    vessel.rotation.set(0, 0, 0);
    vessel.volume = 50;
  }
  point("pointermove", at(0, 0.1));
  run(1);
  near(bottle.position.x, 0.25, 1e-9);
  near(beaker.position.y, 0, 1e-9);
  assert.equal(bottle.volume + beaker.volume + flask.volume, 150);
});

/** How far the corners of a piece of gear reach into a vessel, in metres. */
function sunk(vessel: Vessel, gear: Gear) {
  const { bottom, slices } = new Outline(vessel), corner = new Vector3();
  vessel.updateWorldMatrix(true, false);
  let most = 0;
  for (const mesh of gear.meshes) {
    const { position } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      vessel.worldToLocal(corner.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld));
      const slice = slices[Math.floor((corner.y - bottom) / 0.004)];
      if (corner.y > bottom && slice) most = Math.max(most, Math.min(slice.radius - Math.hypot(corner.x, corner.z), corner.y - bottom));
    }
  }
  return most;
}

/** A piece of gear in the middle of a scene with the beaker to its right, moved with the keys. */
function bench(gear: Gear, vessel: Vessel = new Beaker()) {
  const setup = lab({ others: [vessel] }), scene = new Scene().add(gear, setup.beaker, setup.flask, vessel);
  setup.beaker.position.set(0, 0, 1);
  setup.flask.position.set(0.3, 0, 1);
  scene.updateMatrixWorld(true);
  const where = () => vessel.getWorldPosition(new Vector3());
  /** Moves it by a number of key presses, and hands back how deep it was in the gear and how high it went. */
  const walk = (right: number, up = 0, frames = 6) => {
    let deepest = 0, highest = 0;
    const watch = (count: number) => {
      for (let frame = 0; frame < count; frame++) {
        setup.hands.update(1 / 60);
        deepest = Math.max(deepest, sunk(vessel, gear));
        highest = Math.max(highest, where().y);
      }
    };
    for (let i = 0; i < Math.max(Math.abs(right), Math.abs(up)); i++) {
      setup.hands.nudge(vessel, Math.sign(right), Math.sign(up));
      watch(frames);
    }
    watch(40);
    return { deepest, highest };
  };
  const drop = () => {
    setup.hands.release(vessel);
    setup.run(2);
    return where();
  };
  return { ...setup, scene, vessel, where, walk, drop };
}

test("a vessel let go over gear stands on its surface, elsewhere on the bench, and never in the gear", () => {
  for (const Kind of [Hotplate, Tripod, Stand, TestTubeRack, BunsenBurner]) {
    const stood = new Set<string>();
    for (const steps of [6, 10, 14, 17, 20, 23, 26, 34]) {
      const gear = new Kind(), { vessel, scene, walk, drop } = bench(gear), { top, surface } = gear as Gear;
      vessel.position.x = 0.3;
      // Every other time the hand goes there in no time.
      const { deepest } = walk(-steps, 0, steps % 4 ? 6 : 0), { x, y, z } = drop(), on = top !== undefined && y > 0.004;
      assert.ok(deepest < 0.003, `${Kind.name} is ${deepest} into the beaker after ${steps} steps`);
      assert.ok(sunk(vessel, gear) < 0.001, `${Kind.name} is in the beaker that was let go after ${steps} steps`);
      near(y, on ? top : 0, 1e-6);
      assert.ok(vessel.parent === (on ? gear : scene), `${Kind.name} after ${steps} steps`);
      if (on) assert.ok(x - 0.03 > surface!.min.x && x + 0.03 < surface!.max.x && z - 0.03 > surface!.min.y && z + 0.03 < surface!.max.y, `${Kind.name}: ${x} is over the edge`);
      stood.add(on ? "gear" : "bench");
    }
    // The shelf of a rack covers its board, and a burner has no surface.
    assert.deepEqual([...stood].sort(), Kind === TestTubeRack || Kind === BunsenBurner ? ["bench"] : ["bench", "gear"], Kind.name);
  }
});

test("a flask comes off a hotplate and goes back on to it", () => {
  const plate = new Hotplate(), flask = new ConicalFlask(), { scene, where, walk, drop } = bench(plate, flask);
  plate.hold(flask);
  walk(-16);
  near(drop().y, 0, 1e-6);
  assert.ok(flask.parent === scene);
  walk(16);
  near(drop().y, plate.top, 1e-6);
  assert.ok(flask.parent === plate);
  plate.position.x = 0.2;
  assert.ok(where().x > 0.15, "it goes along with the plate");
});

test("a test tube comes straight up out of a rack, and goes back if it is let go over its hole", () => {
  const rack = new TestTubeRack(), tube = new TestTube(), { hands, scene, where, walk, drop, run } = bench(rack, tube);
  rack.hold(tube, 2);
  const start = where();
  hands.take(tube);
  run(0.5);
  near(where().y, start.y + 0.012, 1e-3);
  near(drop().distanceTo(start), 0, 1e-6);
  hands.nudge(tube, 0, -1);
  let aside = 0;
  for (let i = 0; i < 90; i++) {
    hands.update(1 / 60);
    if (where().y < 0.1) aside = Math.max(aside, Math.hypot(where().x - start.x, where().z - start.z));
  }
  near(aside, 0, 1e-6);
  assert.ok(where().z > start.z + 0.01);
  near(drop().distanceTo(start), 0, 1e-6);
  assert.ok(tube.parent === rack);
  walk(0, -6);
  near(drop().y, 0, 1e-6);
  assert.ok(tube.parent === scene);
  assert.ok(sunk(tube, rack) < 0.001);
});

test("a stand has a clamp to pass under, and a rod to go round", () => {
  const stand = new Stand(), { hands, vessel, where, walk, drop, run } = bench(stand);
  stand.hold(new Burette(), 0.2);
  vessel.position.set(0.3, 0, -0.125);
  const { deepest, highest } = walk(-34);
  assert.ok(deepest < 0.003 && highest < 0.1, `${deepest} into the stand and ${highest} high`);
  assert.ok(where().x < -0.15, `it is held up at ${where().x}`);
  drop();
  vessel.position.set(0.3, 0, 0);
  walk(-20);
  const { x, y } = drop();
  near(y, stand.top, 1e-6);
  near(x, 0, 0.03);

  // The beaker below is no reason to go there before it is moved.
  const round = new RoundBottomFlask(), clamp = stand.hold(round, 0.15), held = round.getWorldPosition(new Vector3());
  hands.vessels.push(round);
  hands.take(round);
  run(0.3);
  hands.release(round);
  run(1);
  near(round.getWorldPosition(new Vector3()).distanceTo(held), 0, 1e-6);
  assert.ok(round.parent === clamp);
});

test("pouring works on gear, and clear of it", () => {
  for (const [gear, Tall] of [[new Hotplate(), Beaker], [new Tripod(), Beaker], [new Hotplate(), MeasuringCylinder]] as const) {
    const flask = new ConicalFlask(), tall = new Tall(), { hands, run } = bench(gear, flask), poured: number[] = [];
    gear.hold(flask);
    gear.parent!.add(tall);
    hands.vessels.push(tall);
    tall.position.x = 0.25;
    tall.volume = 0.7 * tall.capacity;
    hands.addEventListener("pourend", ({ volume, spilled, to }) => {
      assert.ok(to === flask);
      near(spilled, 0, 1e-9);
      poured.push(volume);
    });
    let ready = false, deepest = 0;
    hands.addEventListener("aim", ({ below }) => { ready ||= below === flask; });
    for (let i = 0; i < 20 && !ready; i++) {
      hands.nudge(tall, -1, 0);
      run(0.15);
    }
    assert.ok(ready, `${gear.constructor.name} and ${Tall.name}`);
    for (let i = 0; i < 12; i++) {
      hands.nudge(tall, 0, 1);
      run(0.1);
      deepest = Math.max(deepest, sunk(tall, gear));
    }
    hands.release(tall);
    run(3);
    assert.ok(poured.length && poured[0] > 1, `${poured} poured`);
    assert.ok(deepest < 0.001 && sunk(tall, gear) < 0.001, `${deepest} into ${gear.constructor.name}`);
  }
});
