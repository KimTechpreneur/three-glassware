import assert from "node:assert/strict";
import { test } from "node:test";
import type { InterleavedBufferAttribute, InstancedBufferGeometry } from "three";
import "./canvas.ts";
import { Beaker, Bubbles, ConicalFlask, type Vessel } from "../src/index.ts";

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
