import assert from "node:assert/strict";
import { test } from "node:test";
import { BoxGeometry, Color, Group, Mesh, MeshBasicMaterial, Vector3 } from "three";
import { Beaker, OpenVessel, Pipette, type Profile } from "../src/index.ts";

test("a volume that is not a number counts as empty", () => {
  const beaker = new Beaker();
  beaker.volume = NaN;
  assert.equal(beaker.volume, 0);
});

test("a size that is not made names the ones that are", () => {
  assert.throws(() => new Beaker(300 as 250), /No size 300.*50, 100, 150, 250/);
});

test("receiving an amount that is not a number changes nothing", () => {
  const beaker = new Beaker();
  beaker.volume = 50;
  beaker.color.set("teal");
  beaker.receive(NaN, new Color("red"));
  assert.equal(beaker.volume, 50);
  assert.equal(beaker.color.getHexString(), "008080");
});

test("a colour can be set like any other value", () => {
  const beaker = new Beaker(), { color } = beaker;
  beaker.color = "red";
  assert.equal(beaker.color, color);
  assert.equal(color.getHexString(), "ff0000");
});

test("liquid received without a colour is more of the same", () => {
  const beaker = new Beaker();
  beaker.volume = 50;
  beaker.color.set("teal");
  assert.equal(beaker.receive(5), 0);
  assert.equal(beaker.volume, 55);
  assert.equal(beaker.color.getHexString(), "008080");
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

test("tipping holds the lip in place inside a moved and turned group", () => {
  const beaker = new Beaker(), bench = new Group().add(beaker), lip = new Vector3(0.3, 1.2, -0.1);
  bench.position.set(1, 2, 3);
  bench.rotation.y = 0.7;
  bench.scale.setScalar(2);
  for (const angle of [0, 0.6, 1.4]) {
    beaker.tip(angle, lip);
    assert.ok(beaker.outlet.distanceTo(lip) < 1e-9);
  }
});

test("your own outline fills, pours and clones like a built in item", () => {
  const inside: Profile = [[0, 0.002], [0.01, 0.002], [0.01, 0.1]], wall: Profile = [[0, 0], [0.012, 0], [0.012, 0.1], [0.01, 0.1], [0.01, 0.002], [0, 0.002]];
  const tube = new OpenVessel(inside, wall);
  tube.volume = 15;
  assert.ok(Math.abs(tube.level - (0.002 + 15e-6 / (Math.PI * 0.01 ** 2))) < 1e-6);
  tube.rotation.z = 1.5;
  const copy = tube.clone();
  assert.ok(tube.outflow > 0);
  assert.equal(copy.outflow, tube.outflow);
  assert.equal(copy.children.length, tube.children.length);
});
