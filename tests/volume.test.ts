import assert from "node:assert/strict";
import { test } from "node:test";
import { brimful, levelOf, radiusAt, surfaceArea, tiltLeft, volumeBelow, type Profile } from "../src/volume.ts";

const cylinder: Profile = [[0, 0], [0.03, 0], [0.03, 0.08]];
const cone: Profile = [[0, 0.004], [0.0385, 0.004], [0.0125, 0.099]];
const near = (got: number, want: number, within: number) => assert.ok(Math.abs(got - want) <= within, `${got} is not ${want}`);

test("an upright cylinder fills evenly", () => {
  const area = Math.PI * 0.03 ** 2;
  for (const volume of [0, 1, 50, 200]) near(levelOf(cylinder, volume), (volume * 1e-6) / area, 1e-6);
});

test("a cone holds what the frustum formula says", () => {
  const [a, b, h] = [0.0385, 0.0125, 0.095];
  near(volumeBelow(cone, 0.099), (Math.PI * h * (a * a + a * b + b * b) * 1e6) / 3, 0.05);
});

test("a cone rises faster as it narrows", () => {
  const rise = (from: number) => levelOf(cone, from + 25) - levelOf(cone, from);
  assert.ok(rise(150) > rise(50) * 1.5);
});

test("level and volume undo each other at any tilt", () => {
  for (const shape of [cylinder, cone])
    for (const degrees of [0, 0.5, 5, 45, 90, 135])
      for (const volume of [5, 60, 150]) {
        const up = Math.cos((degrees * Math.PI) / 180);
        near(volumeBelow(shape, levelOf(shape, volume, up), up), volume, 0.01);
      }
});

test("the level does not jump when a vessel starts to tip", () => {
  let last = levelOf(cylinder, 100);
  for (let degrees = 0.1; degrees < 10; degrees += 0.1) {
    const level = levelOf(cylinder, 100, Math.cos((degrees * Math.PI) / 180));
    near(level, last, 0.0002);
    last = level;
  }
});

test("a tipped cylinder keeps half its volume when the surface runs from rim to base edge", () => {
  near(brimful(cylinder, Math.cos(Math.atan(0.08 / 0.06))), brimful(cylinder) / 2, 0.1);
});

test("a vessel on its side holds nothing back", () => {
  near(brimful(cylinder, 0), 0, 1e-9);
});

test("an empty vessel has its surface on the floor and a full one at the rim", () => {
  near(levelOf(cone, 0), 0.004, 1e-6);
  near(levelOf(cone, 1000), 0.099, 1e-6);
});

test("a cone is full at its rim and empty at its tip, either way up", () => {
  const tip: Profile = [[0, 0], [0.03, 0.09]], all = (Math.PI * 0.03 ** 2 * 0.09 * 1e6) / 3;
  near(volumeBelow(tip, 0.09), all, 1e-9);
  near(volumeBelow(tip, 0, -1), all, 1e-9);
  assert.equal(volumeBelow(tip, 0), 0);
});

test("a tilted surface is a stretched disc", () => {
  const disc = Math.PI * 0.03 ** 2;
  near(surfaceArea(cylinder, 0.04) / disc, 1, 1e-3);
  near(surfaceArea(cylinder, 0.04, Math.cos(0.5)) / disc, 1 / Math.cos(0.5), 1e-3);
});

test("the tilt left before it spills ends where the surface meets the rim", () => {
  const volume = brimful(cylinder, Math.cos(0.7));
  near(tiltLeft(cylinder, volume, 0, 1.5), 0.7, 0.002);
  near(tiltLeft(cylinder, volume, 0.5, 1.5), 0.2, 0.002);
  assert.equal(tiltLeft(cylinder, volume, 0, 0.3), 0.3);
  assert.equal(tiltLeft(cylinder, volume, 0.8, 0.3), 0);
});

test("the radius follows the outline", () => {
  near(radiusAt(cone, 0.004), 0.0385, 1e-9);
  near(radiusAt(cone, 0.0515), 0.0255, 1e-9);
  near(radiusAt(cone, 0.099), 0.0125, 1e-9);
});
