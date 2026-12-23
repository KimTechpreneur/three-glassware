import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three";
import "./canvas.ts";
import { Beaker, Burette, ConicalFlask, OpenVessel, Pipette, type Profile, type Vessel } from "../src/index.ts";
import { volumeBelow } from "../src/volume.ts";

/** A straight tube of this inner radius. */
const tube = (radius: number) => {
  const inside: Profile = [[0, 0], [radius, 0], [radius, 0.2]];
  return new OpenVessel(inside, inside);
};

/** Carries the vessel a few centimetres, stops it, and returns the lean of its surface for every frame after that. */
function shove(vessel: Vessel, frame = 1 / 240, seconds = 1) {
  for (let t = 0; t < 0.1; t += frame) {
    vessel.update(frame);
    vessel.position.x += 0.3 * frame;
  }
  return Array.from({ length: Math.round(seconds / frame) }, () => {
    vessel.update(frame);
    return vessel.normal.x;
  });
}

test("the surface swings as fast as the first wave in a round tank", () => {
  for (const [radius, depth] of [[0.03, 0.06], [0.03, 0.01], [0.06, 0.03]]) {
    const vessel = tube(radius);
    vessel.volume = Math.PI * radius ** 2 * depth * 1e6;
    const lean = shove(vessel, 1 / 2400, 3), crossings = lean.flatMap((x, i) => (i > 9 && x * lean[i - 1] < 0 ? [i / 2400] : []));
    const rate = (Math.PI * (crossings.length - 1)) / (crossings[crossings.length - 1] - crossings[0]);
    const wave = 1.8412 / radius, want = Math.sqrt(9.81 * wave * Math.tanh(wave * depth));
    assert.ok(Math.abs(rate / want - 1) < 0.02, `${rate} is not ${want}`);
  }
});

test("a beaker is still swinging when a burette has long settled", () => {
  const late = [new Beaker(), new Burette()].map((vessel) => {
    vessel.volume = vessel.capacity / 2;
    return Math.max(...shove(vessel).slice(120).map(Math.abs));
  });
  assert.ok(late[0] > 0.02 && late[1] < late[0] / 20, `${late}`);
});

test("a swinging surface keeps its volume and stays below the rim", () => {
  const at = new Vector3();
  for (const vessel of [new Beaker(), new ConicalFlask(), new Burette(), new Pipette()]) for (const share of [0.02, 0.5, 0.97, 1]) {
    vessel.volume = share * vessel.capacity;
    let steepest = 0;
    for (let i = 0; i < 300; i++) {
      vessel.position.set(0.06 * Math.sin(i * 0.21), 0.02 * Math.sin(i * 0.3), 0.05 * Math.sin(i * 0.13));
      vessel.rotation.set(0.1 * Math.sin(i * 0.05), 0, 0.1 * Math.sin(i * 0.07));
      vessel.volume = Math.min(vessel.volume, share * vessel.capacity);
      vessel.update(1 / 60);
      const inside = vessel["inside"], [radius, top] = inside[inside.length - 1], { normal } = vessel;
      const up = new Vector3(0, 1, 0).transformDirection(vessel.matrixWorld).dot(normal);
      const height = (vessel.surfaceAt(vessel.getWorldPosition(at)) - at.y) * normal.y;
      assert.ok(Math.abs(volumeBelow(inside, height, up) - vessel.volume) < 1e-6 * vessel.capacity);
      steepest = Math.max(steepest, 1 - normal.y);
      // A leaning vessel that is too full stands above its rim even when calm, and pours.
      if (vessel.level > vessel.brim) continue;
      for (let turn = 0; turn < 12; turn++) {
        vessel.localToWorld(at.set(radius * Math.cos(turn), top, radius * Math.sin(turn)));
        assert.ok(vessel.surfaceAt(at) <= at.y + 1e-6, `${vessel.constructor.name} at ${share}`);
      }
    }
    if (share === 0.5) assert.ok(steepest > 1e-3);
  }
});

test("any frame time and a long pause leave a calm end", () => {
  for (const frame of [1 / 240, 1 / 60, 1 / 7, 3, 3600]) {
    const beaker = new Beaker();
    beaker.volume = 120;
    for (let i = 0; i < 200; i++) {
      beaker.position.x = Math.sin(i);
      beaker.update(frame);
      assert.ok(beaker.normal.y > 0.88 && beaker.normal.y <= 1, `${beaker.normal.y} at ${frame} s`);
    }
    for (let t = 0; t < 20; t += frame) beaker.update(frame);
    beaker.update(frame);
    beaker.update(frame);
    assert.deepEqual(beaker.normal.toArray(), [0, 1, 0]);
  }
});

test("a vessel that is never updated, or carried evenly, stays calm", () => {
  const still = new Beaker(), carried = new Beaker();
  still.volume = carried.volume = 120;
  still.position.x = 3;
  assert.equal(still.surfaceAt(new Vector3(3.01, 0, 0)), still.level);
  for (let i = 0; i < 1200; i++) {
    carried.position.x = i / 600;
    carried.update(1 / 60);
  }
  assert.ok(1 - carried.normal.y < 1e-9);
});
