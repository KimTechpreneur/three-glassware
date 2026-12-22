import assert from "node:assert/strict";
import { test } from "node:test";
import { brimful, levelOf, volumeBelow, type Profile } from "../../src/volume.ts";
import { between, forAll, type Random } from "./forall.ts";
import { isOutline, outline } from "./outlines.ts";

interface Case { shape: Profile; up: number; share: number }

const tilted = (random: Random): Case => ({
  shape: outline(random),
  up: random() < 0.15 ? [1, 0, -1][Math.floor(random() * 3)] : Math.cos(between(random, 0, Math.PI)),
  share: random() < 0.1 ? Math.round(random()) : random(),
});
const valid = ({ shape, up, share }: Case) => isOutline(shape) && Math.abs(up) <= 1 && share >= 0 && share <= 1;
const capacity = (shape: Profile) => volumeBelow(shape, shape.at(-1)![1]);
/** A thousandth of the vessel, and never finer than a hundredth of a drop. */
const slack = (shape: Profile) => Math.max(0.0005, capacity(shape) * 0.001);

test("the level for a volume holds that volume, at any tilt", () => {
  forAll(2000, tilted, ({ shape, up, share }) => {
    const volume = share * capacity(shape), held = volumeBelow(shape, levelOf(shape, volume, up), up);
    assert.ok(Math.abs(held - volume) <= slack(shape), `asked for ${volume} cm³, level holds ${held}`);
  }, valid);
});

test("more liquid never stands lower", () => {
  forAll(2000, (random) => ({ ...tilted(random), more: random() }), ({ shape, up, share, more }) => {
    const all = capacity(shape), low = levelOf(shape, share * all, up), high = levelOf(shape, Math.min(1, share + more) * all, up);
    assert.ok(high >= low - 1e-9, `level fell from ${low} to ${high}`);
  }, (c) => valid(c) && c.more >= 0);
});

test("volume and level are always numbers, and volume stays within the vessel", () => {
  forAll(3000, (random) => ({ ...tilted(random), level: between(random, -0.8, 0.8) }), ({ shape, up, share, level }) => {
    const all = capacity(shape);
    for (const volume of [volumeBelow(shape, level, up), brimful(shape, up)])
      assert.ok(volume >= 0 && volume <= all * (1 + 1e-9), `${volume} cm³ in a vessel of ${all}`);
    assert.ok(Number.isFinite(levelOf(shape, share * all, up)));
  }, (c) => valid(c) && Number.isFinite(c.level));
});

test("a tiny change of tilt does not make the surface jump", () => {
  forAll(2000, tilted, ({ shape, up, share }) => {
    const volume = share * capacity(shape), near = Math.max(-1, up - 1e-9);
    // Empty and full have no single surface height once tipped.
    if (share < 0.02 || share > 0.98) return;
    const jump = Math.abs(levelOf(shape, volume, up) - levelOf(shape, volume, near));
    assert.ok(jump < 0.001, `surface moved ${jump} m`);
  }, valid);
});

test("a tilted cylinder holds its area times the depth at the axis", () => {
  forAll(2000, (random) => ({ radius: between(random, 0.005, 0.05), height: between(random, 0.02, 0.3), angle: between(random, 0, 1.4), at: random() }),
    ({ radius, height, angle, at }) => {
      const up = Math.cos(angle), rise = radius * Math.sin(angle), low = rise, high = height * up - rise;
      if (high <= low) return;
      const level = low + at * (high - low), shape: Profile = [[0, 0], [radius, 0], [radius, height]];
      const want = Math.PI * radius ** 2 * (level / up) * 1e6, got = volumeBelow(shape, level, up);
      assert.ok(Math.abs(got - want) <= capacity(shape) * 0.005, `${got} cm³, formula says ${want}`);
    }, ({ radius, height, angle, at }) => radius >= 0.005 && height >= 0.02 && angle >= 0 && angle <= 1.4 && at >= 0 && at <= 1);
});
