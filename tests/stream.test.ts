import assert from "node:assert/strict";
import { test } from "node:test";
import { Group, InstancedMesh, Mesh, Vector3, type Object3D } from "three";
import { Beaker, Burette, ConicalFlask, Pour } from "../src/index.ts";
import { Splash } from "../src/splash.ts";
import type { Stream } from "../src/stream.ts";
import { TipVessel } from "../src/tip-vessel.ts";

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
