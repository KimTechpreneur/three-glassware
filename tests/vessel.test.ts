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

test("a clone keeps the liquid and extra parts, once each", () => {
  const pipette = new Pipette();
  const label = new Mesh();
  pipette.add(label);
  pipette.volume = 20;
  pipette.open = 0.5;
  pipette.color.set("teal");
  const copy = pipette.clone();
  assert.equal(copy.children.length, pipette.children.length);
  assert.equal(copy.volume, 20);
  assert.equal(copy.open, 0.5);
  copy.color.set("red");
  assert.equal(pipette.color.getHexString(), "008080");
});

test("dispose leaves parts that the user added alone", () => {
  const beaker = new Beaker(), material = new MeshBasicMaterial();
  let freed = false;
  material.addEventListener("dispose", () => { freed = true; });
  beaker.add(new Mesh(new BoxGeometry(), [material]));
  beaker.dispose();
  assert.equal(freed, false);
});
