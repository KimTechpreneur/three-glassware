import assert from "node:assert/strict";
import { test } from "node:test";
import { Color, type InterleavedBufferAttribute, type InstancedBufferGeometry } from "three";
import "./canvas.ts";
import { Beaker, Bubbles, ConicalFlask, Plume, type Vessel } from "../src/index.ts";

function fizz(vessel: Vessel, rate: number, frame: number, seconds = 2) {
  const bubbles = new Bubbles(vessel, 3);
  bubbles.rate = rate;
  for (let i = 0; i < Math.round(seconds / frame); i++) bubbles.update(frame);
  return bubbles;
}

function drawn(bubbles: Bubbles) {
  const { instanceCount, attributes } = bubbles.geometry as InstancedBufferGeometry, place = attributes.aPlace as InterleavedBufferAttribute;
  return Array.from({ length: instanceCount }, (_, i) => ({ x: place.getX(i), y: place.getY(i), z: place.getZ(i), radius: Math.abs(place.getW(i)) }));
}

function half(vessel: Vessel) {
  vessel.volume = vessel.capacity / 2;
  return vessel;
}

test("the same seed gives the same bubbles at any frame rate", () => {
  const slow = drawn(fizz(half(new Beaker()), 0.7, 1 / 30)), fast = drawn(fizz(half(new Beaker()), 0.7, 1 / 120));
  assert.ok(slow.length > 100);
  assert.deepEqual(slow, fast);
});

test("bubbles stay between the glass of a tipped flask", () => {
  const flask = half(new ConicalFlask());
  flask.rotation.z = 0.6;
  const radius = (y: number) => (y < 0.099 ? 0.0385 + ((0.0125 - 0.0385) * (y - 0.004)) / 0.095 : 0.0125);
  for (const { x, y, z, radius: own } of drawn(fizz(flask, 1, 1 / 60))) {
    assert.ok(Math.hypot(x, z) <= radius(y) + own / 2 + 1e-4 && y >= 0.004 - 1e-6 && y < 0.1405);
  }
});

test("there is no gas without liquid or without a rate", () => {
  assert.equal(drawn(fizz(new Beaker(), 1, 1 / 60)).length, 0);
  assert.equal(drawn(fizz(half(new Beaker()), 0, 1 / 60)).length, 0);
});

test("bubbles stop when the rate goes to nothing", () => {
  const bubbles = fizz(half(new Beaker()), 0.5, 1 / 60);
  assert.ok(drawn(bubbles).length > 50);
  bubbles.rate = 0;
  for (let i = 0; i < 300; i++) bubbles.update(1 / 60);
  assert.equal(drawn(bubbles).length, 0);
});

function wait(plume: Plume, seconds: number) {
  for (let i = 0; i < Math.round(seconds * 60); i++) plume.update(1 / 60);
}

/** Lets `volume` of a colour in, again and again, and gives the plumes that are drawn. */
function drip(vessel: Vessel, color: string, volume: number, times: number, apart: number) {
  const plume = new Plume(vessel), { aDrop, aDye } = plume.geometry.attributes;
  for (let i = 0; i < times; i++) {
    vessel.receive(volume, new Color(color));
    wait(plume, apart);
  }
  // The last of a stream comes in a moment later.
  wait(plume, 0.2);
  const all = Array.from({ length: aDrop.count }, (_, i) => ({ born: aDrop.getZ(i), volume: aDrop.getW(i), color: new Color(aDye.getX(i), aDye.getY(i), aDye.getZ(i)) }));
  return { plume, plumes: all.filter(({ born }) => born >= 0) };
}

test("a plume has the colour that came in, not the colour of the mix", () => {
  const { plumes: [plume] } = drip(half(new Beaker()), "#c1121f", 0.5, 1, 0.2);
  assert.equal(plume.color.getHexString(), "c1121f");
});

test("each drop makes one plume, and a stream gathers into a few", () => {
  assert.equal(drip(half(new Beaker()), "#c1121f", 0.05, 4, 0.5).plumes.length, 4);
  const { plumes } = drip(half(new Beaker()), "#c1121f", 0.1, 30, 1 / 60);
  assert.ok(plumes.length >= 4 && plumes.length <= 6);
  assert.ok(Math.abs(plumes.reduce((sum, { volume }) => sum + volume, 0) - 3) < 1e-6);
});

test("liquid of the same colour makes no plume", () => {
  const beaker = half(new Beaker());
  assert.equal(drip(beaker, `#${beaker.color.getHexString()}`, 1, 3, 0.2).plumes.length, 0);
});

test("a plume is not drawn once it has spread", () => {
  const { plume } = drip(half(new Beaker()), "#c1121f", 0.05, 1, 0.5);
  assert.ok(plume.visible);
  wait(plume, 8);
  assert.ok(!plume.visible);
});
