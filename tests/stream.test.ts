import assert from "node:assert/strict";
import { test } from "node:test";
import { Group, InstancedMesh, Mesh, Vector3, type Object3D } from "three";
import { Beaker, Burette, ConicalFlask, Funnel, MeasuringCylinder, Pour } from "../src/index.ts";
import { Splash } from "../src/splash.ts";
import type { Stream } from "../src/stream.ts";
import { TipVessel } from "../src/tip-vessel.ts";
import { SIDES } from "../src/vessel.ts";

function run(pour: Pour, seconds: number, frame = 1 / 60) {
  for (let i = 0; i < Math.round(seconds / frame); i++) pour.update(frame);
}

/** A tap held `height` metres over the foot of a flask. */
function overTap(open: number, height = 0.2) {
  const burette = new Burette(), flask = new ConicalFlask();
  burette.position.y = height;
  burette.reading = 0;
  burette.open = open;
  flask.volume = 40;
  return { burette, flask, pour: new Pour(burette, flask) };
}

/** Radius of a tap's tip in metres, and the speed of the liquid in it. */
function tipOf(burette: Burette) {
  const bore = burette["inside"][0][0];
  return { bore, speed: (burette.outflow * 1e-6) / (Math.PI * bore ** 2) };
}

/** The points that are drawn of a stream's skin, in world space. */
function skin(pour: Object3D) {
  const mesh = pour.children[0].children[0] as Mesh, { index, attributes: { position }, drawRange } = mesh.geometry;
  pour.updateMatrixWorld();
  return Array.from({ length: drawRange.count }, (_, i) => new Vector3().fromBufferAttribute(position, index!.getX(i)).applyMatrix4(mesh.matrixWorld));
}

/** The places of the balls that are drawn. */
function balls(pour: Object3D) {
  const { count, instanceMatrix: { array } } = pour.children[0].children[1] as InstancedMesh;
  return Array.from({ length: count }, (_, i) => new Vector3(array[i * 16 + 12], array[i * 16 + 13], array[i * 16 + 14]));
}

test("a stream goes from the outlet to the surface inside a moved group", () => {
  const { burette, flask, pour } = overTap(1), bench = new Group().add(burette, flask, pour);
  bench.position.set(2, 1, 0);
  run(pour, 1);
  const heights = skin(pour).map(({ y }) => y);
  assert.ok(Math.abs(Math.max(...heights) - burette.outlet.y) < 0.002);
  assert.ok(Math.abs(Math.min(...heights) - flask.level) < 0.002);
});

/** The sharpest turn of a stream between two of its rings, in degrees. Where it has no width, one part ends and the next begins. */
function sharpest(pour: Object3D) {
  const { drawRange, attributes: { position } } = (pour.children[0].children[0] as Mesh).geometry, sides = SIDES;
  let worst = 0, last: Vector3 | undefined, step: Vector3 | undefined;
  for (let ring = 0; ring <= drawRange.count / (sides * 6); ring++) {
    const points = Array.from({ length: sides }, (_, i) => new Vector3().fromBufferAttribute(position, ring * sides + i));
    const middle = points.reduce((sum, point) => sum.addScaledVector(point, 1 / sides), new Vector3());
    if (points[0].distanceTo(middle) < 1e-5) {
      last = step = undefined;
      continue;
    }
    const way: Vector3 | undefined = last && middle.clone().sub(last);
    if (way && way.length() < 1e-5) continue;
    if (step && way) worst = Math.max(worst, (way.angleTo(step) * 180) / Math.PI);
    last = middle;
    step = way;
  }
  return worst;
}

for (const [scene, slow] of [["in the README", false], ["in Getting started", true]] as const) {
  for (const rate of [30, 60, 144]) test(`the stream ${scene} never folds at ${rate} frames a second`, () => {
    const flask = new ConicalFlask(), beaker = new Beaker(), pour = new Pour(beaker, flask), lip = new Vector3(0.012, 0.16, 0);
    beaker.volume = 150;
    for (let frame = 0; frame < 5 * rate; frame++) {
      beaker.tip(slow ? Math.min(1.6, 0.3 + frame / rate / 2) : 1.6, lip);
      pour.update(1 / rate);
      const turn = sharpest(pour);
      assert.ok(turn < 10, `a turn of ${turn.toFixed(1)} degrees at ${(frame / rate).toFixed(2)} s`);
      assert.ok(Math.abs(beaker.volume + flask.volume + pour.inFlight + pour.spilled - 150) < 1e-9);
    }
  });
}

test("a stream begins at the mouth, not inside the liquid", () => {
  const beaker = new Beaker(), pour = new Pour(beaker, new ConicalFlask());
  beaker.volume = 150;
  beaker.tip(1.6, new Vector3(0.012, 0.16, 0));
  run(pour, 0.2);
  const inside = Math.max(...skin(pour).map((point) => beaker["mouth"][1] - beaker.worldToLocal(point).y));
  assert.ok(Math.abs(inside) < 0.004, `${inside} m inside`);
});

test("a stream begins as high and as low as the liquid that stands in the mouth", () => {
  for (const from of [new Beaker(), new ConicalFlask(), new MeasuringCylinder()]) for (let angle = 0.8; angle < 2.6; angle += 0.2) for (const share of [0.3, 0.8]) {
    const pour = new Pour(from, new ConicalFlask());
    from.volume = share * from.capacity;
    from.tip(angle, new Vector3(0.012, 0.2, 0));
    pour.update(1e-4);
    if (!from.outflow) continue;
    const { position } = (pour.children[0].children[0] as Mesh).geometry.attributes, heights = Array.from({ length: SIDES }, (_, i) => position.getY(i));
    const [low, high] = [from["lowest"](new Vector3(), from["mouth"]).y, Math.min(from.level, from["around"](new Vector3(), from["mouth"], 0).y)];
    const off = Math.max(Math.abs(Math.min(...heights) - low), Math.abs(Math.max(...heights) - high));
    assert.ok(off < 0.0002, `${(off * 1000).toFixed(2)} mm off at ${angle.toFixed(1)} radians`);
  }
});

test("a stream from a tip stays in the middle of it", () => {
  const { burette, pour } = overTap(0.5);
  run(pour, 1);
  const across = skin(pour).map(({ x }) => x);
  assert.ok(Math.abs(Math.max(...across) + Math.min(...across)) < 1e-6 && burette.outflow);
});

test("a stream comes over the lip at every tilt, and never starts below it", () => {
  const beaker = new Beaker(), pour = new Pour(beaker, new ConicalFlask()), lip = new Vector3(0.012, 0.16, 0);
  beaker.volume = 150;
  for (let angle = 0.3; angle < 1.6; angle += 1 / 120) {
    beaker.tip(angle, lip);
    pour.update(1 / 60);
    if (!pour["falling"]["flow"]) continue;
    const { position } = (pour.children[0].children[0] as Mesh).geometry.attributes;
    const lowest = Math.min(...Array.from({ length: SIDES }, (_, i) => position.getY(i)));
    assert.ok(lowest > beaker.outlet.y, `${((beaker.outlet.y - lowest) * 1000).toFixed(1)} mm below the lip at ${angle.toFixed(2)} radians`);
  }
});

test("what runs over a rim stays near the glass", () => {
  const from = new Beaker(), full = new Funnel(), pour = new Pour(from, full);
  full.open = 0;
  full.volume = full.capacity;
  from.volume = 100;
  from.tip(1.6, new Vector3(0.012, 0.17, 0));
  run(pour, 0.4);
  const { drawRange, attributes: { position } } = (pour["running"].children[0] as Mesh).geometry, rim = full["mouth"][0];
  assert.ok(pour.spilled > 10 && drawRange.count);
  for (let i = 0; i < (drawRange.count / (6 * SIDES) + 1) * SIDES; i++) {
    const off = Math.hypot(position.getX(i), position.getZ(i)) - rim;
    assert.ok(off < 0.012, `${(off * 1000).toFixed(1)} mm from the rim`);
  }
});

test("a stream narrows as it falls faster", () => {
  const { burette, pour } = overTap(0.5), { bore, speed } = tipOf(burette);
  run(pour, 1);
  const wide = Math.max(...skin(pour).filter(({ y }) => Math.abs(burette.position.y - y - 0.05) < 0.005).map(({ x }) => Math.abs(x)));
  const want = bore * Math.sqrt(speed / Math.sqrt(speed ** 2 + 19.62 * 0.05));
  assert.ok(Math.abs(wide / want - 1) < 0.05, `${wide} is not ${want}`);
});

test("liquid leaves a narrow tip no faster than it falls", () => {
  class Dropper extends TipVessel {}
  const dropper = new Dropper([[0.0002, 0], [0.01, 0.01], [0.01, 0.05]], 5), jet = { ...new Pour(dropper, new Beaker())["jet"] };
  dropper.volume = dropper.capacity;
  dropper.open = 1;
  dropper.aim(jet);
  assert.ok(Math.abs(jet.velocity.y + Math.sqrt(2 * 9.81 * 0.05)) < 1e-9, `${jet.velocity.y} m/s`);
});

test("a stream has a head that falls and a tail that lets go", () => {
  const { burette, flask, pour } = overTap(1), top = burette.outlet.y;
  run(pour, 0.05);
  const head = Math.min(...skin(pour).map(({ y }) => y));
  assert.ok(head < top - 0.01 && head > flask.level + 0.05, `head at ${head}`);
  run(pour, 1);
  burette.open = 0;
  run(pour, 0.05);
  assert.ok(Math.max(...skin(pour).map(({ y }) => y)) < top - 0.01);
  assert.ok(pour.inFlight > 0);
  run(pour, 1);
  assert.equal(pour.inFlight, 0);
  assert.deepEqual([skin(pour).length, balls(pour).length], [0, 0]);
});

test("a stream that stops and starts again leaves a gap", () => {
  const { burette, pour } = overTap(0.5), { speed } = tipOf(burette);
  const fallenIn = (seconds: number) => speed * seconds + 4.905 * seconds ** 2;
  for (const [open, seconds] of [[0.5, 0.2], [0, 1 / 30], [0.5, 1 / 60]]) {
    burette.open = open;
    run(pour, seconds);
  }
  const drawn = [...skin(pour).filter(({ x }) => Math.abs(x) > 1e-6), ...balls(pour)].map(({ y }) => burette.outlet.y - y);
  const [low, high] = [fallenIn(1 / 60) + 0.002, fallenIn(1 / 30) - 0.002];
  assert.ok(drawn.some((fallen) => fallen < low) && drawn.some((fallen) => fallen > high));
  assert.ok(!drawn.some((fallen) => fallen > low && fallen < high));
});

test("the last liquid at a lip hangs as a round drop, however little it is", () => {
  const from = new Beaker(), pour = new Pour(from, new ConicalFlask());
  from.volume = 40;
  from.tip(1.6, new Vector3(0, 0.2, 0));
  run(pour, 4);
  const left = skin(pour), size = (axis: "x" | "y") => Math.max(...left.map((p) => p[axis])) - Math.min(...left.map((p) => p[axis]));
  assert.equal(from.volume, 0);
  assert.ok(left.length && size("x") < 2.3 * size("y"), `${size("x") * 1000} by ${size("y") * 1000} mm`);
});

test("a long thin stream breaks into drops and a short one does not", () => {
  const count = (height: number) => {
    const { pour } = overTap(0.3, height);
    run(pour, 1.5);
    return balls(pour).length;
  };
  assert.ok(count(0.9) > count(0.16) + 5, `${count(0.9)} and ${count(0.16)}`);
});

test("rings spread from where the drop landed", () => {
  const { burette, flask, pour } = overTap(0.05), bench = new Group().add(burette, flask, pour);
  burette.position.x = 0.01;
  bench.position.set(1, 2, 0);
  bench.scale.setScalar(3);
  run(pour, 1);
  flask["settle"]();
  const { x, y } = flask["liquid"]["uniforms"].uPoint.value;
  assert.ok(Math.abs(x - burette.outlet.x) < 1e-6 && Math.abs(y - flask.level) < 1e-6, `${x} ${y}`);
});

test("a splash never leaves the vessel", () => {
  for (const [volume, x] of [[20, 0], [120, 0.028], [218.5, 0.01]]) {
    const beaker = new Beaker(), splash = new Splash(), seen: Vector3[] = [];
    beaker.volume = volume;
    splash.burst(new Vector3(x, beaker.level, 0), 3, 1, beaker);
    const canvas = { bead: (point: Vector3) => seen.push(point.clone()) } as unknown as Stream;
    for (let i = 0; i < 300; i++) splash.draw(canvas, beaker, 1 / 1000, 1);
    assert.ok(seen.length > 20);
    for (const point of seen) assert.ok(beaker.catches(point) && point.y < beaker.brim, `${point.toArray()} at ${volume} cm³`);
  }
});

test("a pour draws nothing until liquid leaves", () => {
  const pour = new Pour(new Beaker(), new ConicalFlask());
  const drawn = () => {
    let meshes = 0;
    pour.traverseVisible((part) => { if (part instanceof Mesh) meshes++; });
    return meshes;
  };
  assert.equal(drawn(), 0);
  pour.update(1 / 60);
  assert.equal(drawn(), 0);
});
