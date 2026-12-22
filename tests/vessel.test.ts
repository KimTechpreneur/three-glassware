import assert from "node:assert/strict";
import { test } from "node:test";
import { BoxGeometry, Mesh, MeshBasicMaterial } from "three";
import "./canvas.ts";
import { Beaker, Pipette } from "../src/index.ts";

test("a volume that is not a number counts as empty", () => {
  const beaker = new Beaker();
  beaker.volume = NaN;
  assert.equal(beaker.volume, 0);
});

test("a vessel scaled to nothing still has a level", () => {
  const beaker = new Beaker();
  beaker.volume = 100;
  beaker.scale.setScalar(0);
  assert.equal(beaker.level, 0);
});

test("a pipette does not drain up through its tip", () => {
  const pipette = new Pipette();
  pipette.volume = 25;
  pipette.open = 1;
  pipette.rotation.z = Math.PI;
  assert.equal(pipette.outflow, 0);
});
