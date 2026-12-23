import assert from "node:assert/strict";
import { test } from "node:test";
import { Color, Group, Vector3, type InterleavedBufferAttribute, type InstancedBufferGeometry } from "three";
import { Beaker, Bubbles, Burette, ConicalFlask, Flame, Plume, Precipitate, RoundBottomFlask, Solution, Steam, type Vessel } from "../src/index.ts";
import type { Inside } from "../src/effects/inside.ts";
import { levelOf, radiusAt } from "../src/volume.ts";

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
  const [[, floor]] = flask["inside"];
  for (const { x, y, z, radius } of drawn(fizz(flask, 1, 1 / 60))) {
    assert.ok(Math.hypot(x, z) <= radiusAt(flask["inside"], y) + radius / 2 + 1e-4 && y >= floor);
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
  const plume = new Plume(vessel, new Color(color)), { aDrop } = plume.geometry.attributes;
  for (let i = 0; i < times; i++) {
    vessel.receive(volume, new Color(color));
    wait(plume, apart);
  }
  // The last of a stream comes in a moment later.
  wait(plume, 0.2);
  const all = Array.from({ length: aDrop.count }, (_, i) => ({ born: aDrop.getZ(i), volume: aDrop.getW(i) }));
  return { plume, plumes: all.filter(({ born }) => born >= 0) };
}

test("a plume follows the colour of the vessel it is poured from", () => {
  const burette = new Burette(), beaker = half(new Beaker()), plume = new Plume(beaker, burette.color);
  burette.color.set("#c1121f");
  beaker.receive(0.5, burette.color);
  wait(plume, 0.2);
  const { array } = plume.geometry.attributes.aDye;
  assert.equal(new Color(array[0], array[1], array[2]).getHexString(), "c1121f");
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

/** Makes `cm3` of solid and gives it `seconds` to sink. */
function sink(vessel: Vessel, cm3: number, seconds: number, frame = 1 / 60) {
  const solid = new Precipitate(vessel);
  solid.form(cm3);
  for (let i = 0; i < Math.round(seconds / frame); i++) solid.update(frame);
  return solid;
}

const bed = (solid: Precipitate) => solid["uniforms"].uBed.value as number;

test("solid settles into a bed as high as its volume fills the vessel", () => {
  for (const vessel of [half(new Beaker()), half(new ConicalFlask())]) {
    const solid = sink(vessel, 10, 120);
    assert.ok(Math.abs(bed(solid) - levelOf(vessel["inside"], 10)) < 2e-5);
    assert.ok(Math.abs(solid.amount - 10) < 1e-3);
  }
});

test("no solid is lost while it sinks, and little has landed at the start", () => {
  const early = sink(half(new Beaker()), 10, 2), floor = levelOf(early.vessel["inside"], 0);
  assert.ok(Math.abs(early.amount - 10) < 1e-3);
  assert.ok(bed(early) - floor < (bed(sink(half(new Beaker()), 10, 120)) - floor) / 3);
});

test("solid sinks alike at any frame rate", () => {
  assert.ok(Math.abs(bed(sink(half(new Beaker()), 10, 10, 1 / 30)) - bed(sink(half(new Beaker()), 10, 10, 1 / 120))) < 1e-6);
});

test("liquid that comes in makes its share of solid", () => {
  const beaker = half(new Beaker()), solid = new Precipitate(beaker);
  beaker.receive(10, new Color("white"));
  solid.update(1 / 60);
  assert.ok(!solid.visible);
  solid.share = 0.2;
  beaker.receive(10, new Color("white"));
  solid.update(1 / 60);
  assert.ok(solid.visible && Math.abs(solid.amount - 2) < 1e-6);
});

test("contents set how much solid is drawn, its colour, and the clear liquid that it leaves", () => {
  const beaker = new Beaker(), solid = new Precipitate(beaker);
  beaker.contents = new Solution({ CuSO4: 0.02 }, 150);
  solid.update(1 / 60);
  assert.ok(!solid.visible);
  const { r } = beaker.color;
  beaker.receive(15, new Color("white"), new Solution({ NaOH: 0.5 }, 15));
  assert.ok(beaker.cloud > 0.9);
  solid.update(1 / 60);
  assert.equal(solid.color.getHexString(), "6fb4e0");
  assert.equal(beaker.cloud, 0);
  assert.ok(beaker.color.r > r);
  const { amount } = solid;
  assert.ok(amount > 1 && amount < 5);
  beaker.volume /= 2;
  solid.update(1 / 60);
  assert.ok(Math.abs(solid.amount / amount - 0.5) < 1e-3);
});

test("a swinging surface is the same plane for the vessel and its effects", () => {
  const beaker = half(new Beaker()), { inside } = new Plume(beaker, new Color("red")) as unknown as { inside: Inside };
  beaker.rotation.z = 0.2;
  for (let i = 0; i < 12; i++) {
    beaker.position.x += 0.002 * i;
    beaker.update(1 / 60);
  }
  inside.look();
  assert.ok(inside.face.angleTo(inside.up) > 0.05);
  for (const x of [-0.02, 0.02]) {
    const point = beaker.localToWorld(new Vector3(x, 0.03, 0.01));
    beaker.worldToLocal(point.setY(beaker.surfaceAt(point)));
    assert.ok(Math.abs(point.dot(inside.face) - inside.surface) < 1e-9);
  }
});

test("a plume starts where the drop landed", () => {
  const beaker = half(new Beaker()), plume = new Plume(beaker, new Color("red")), at = new Vector3(0.015, beaker.level, 0);
  beaker.receive(0.05, plume.color);
  beaker.ripple(0, 1, at);
  wait(plume, 0.2);
  const { aDrop } = plume.geometry.attributes;
  assert.ok(aDrop.getX(0) > 0.3 && aDrop.getX(0) < 0.6 && Math.abs(aDrop.getY(0)) < 1e-9);
});

test("effects with nothing to show are hidden", () => {
  const beaker = half(new Beaker()), all = [new Bubbles(beaker), new Plume(beaker, new Color("red")), new Precipitate(beaker)];
  for (const effect of all) effect.update(1 / 60);
  assert.ok(all.every(({ visible }) => !visible));
});

function burn(frame: number, seconds: number, set: Partial<Flame>, flame = new Flame()) {
  Object.assign(flame, set);
  for (let i = 0; i < Math.round(seconds / frame); i++) flame.update(frame);
  return flame;
}

test("a flame goes out when its gas is shut, and comes back", () => {
  const flame = burn(1 / 60, 0.1, { gas: 0 });
  assert.ok(!flame.visible);
  assert.ok(burn(1 / 60, 0.1, { gas: 1 }, flame).visible);
  assert.ok(burn(1 / 60, 0.1, { gas: 0 }, flame).visible);
  assert.ok(!burn(1 / 60, 2, {}, flame).visible);
});

test("the first picture of a flame shows it as it is set", () => {
  const flame = Object.assign(new Flame(), { air: 0.6, gas: 0.8 });
  flame.update(0);
  const { uAir, uGas } = flame["uniforms"];
  assert.deepEqual([uAir.value, uGas.value], [0.6, 0.8]);
});

test("a flame turns to its new air alike at any frame rate, and slower when calm", () => {
  const air = (frame: number, calm = false) => burn(frame, 0.2, { air: 1, calm }, burn(frame, 0.1, { calm }))["uniforms"].uAir.value;
  assert.ok(air(1 / 60) > 0.5 && air(1 / 60) < 0.99);
  assert.ok(Math.abs(air(1 / 30) - air(1 / 120)) < 1e-9);
  assert.ok(air(1 / 60, true) < air(1 / 60) / 1.5);
});

test("a flame stands upright on a tipped burner, at its size", () => {
  const burner = new Group(), flame = new Flame();
  burner.add(flame);
  burner.rotation.z = 0.7;
  burner.scale.setScalar(3);
  flame.position.y = 0.1;
  burner.updateMatrixWorld();
  const mouth = burner.localToWorld(new Vector3(0, 0.1, 0));
  assert.ok(new Vector3(0, 0.01, 0).applyMatrix4(flame.matrixWorld).distanceTo(mouth.setY(mouth.y + 0.03)) < 1e-9);
});

test("a flame spreads under the vessel right above it, and follows a round floor", () => {
  const flame = new Flame(0.005), room = (vessel: Vessel) => burn(1 / 60, 0.05, { roof: vessel }, flame)["uniforms"].uRoom.value;
  const flask = new RoundBottomFlask(), beaker = new Beaker();
  flask.position.y = beaker.position.y = 0.05;
  assert.ok(Math.abs(room(flask).y - 10) < 1e-6 && room(flask).z > 0.01);
  assert.equal(room(beaker).z, 0);
  const { x } = room(beaker);
  beaker.position.x = 0.2;
  assert.ok(room(beaker).y > 20 && room(beaker).x < x);
  beaker.position.set(0, -0.05, 0);
  assert.ok(room(beaker).y > 20);
});

test("steam needs a hot liquid, and fades when it cools", () => {
  const flask = new RoundBottomFlask(), steam = new Steam(flask), wait = (seconds: number) => {
    for (let i = 0; i < seconds * 60; i++) steam.update(1 / 60);
    return steam["uniforms"].uSteam.value;
  };
  wait(0.1);
  assert.ok(!steam.visible);
  steam.rate = 1;
  assert.equal(wait(1), 0);
  assert.ok(!steam.visible);
  half(flask);
  assert.ok(wait(4) > 0.95);
  steam.rate = 0;
  assert.ok(wait(0.1) > 0.5 && steam.visible);
  wait(4);
  assert.ok(!steam.visible);
});

test("steam rises straight up from the high side of a tipped mouth", () => {
  const flask = half(new RoundBottomFlask()), steam = new Steam(flask);
  flask.rotation.z = 0.8;
  flask.position.set(1, 2, 3);
  flask.scale.setScalar(2);
  steam.updateMatrixWorld();
  const mouth = flask.getMouth(new Vector3()), { uStart, uTip } = steam["uniforms"];
  assert.ok(new Vector3(0, 0.01, 0).applyMatrix4(steam.matrixWorld).distanceTo(mouth.clone().setY(mouth.y + 0.02)) < 1e-9);
  // The mouth faces -x, so its high side is towards +x.
  assert.ok(uStart.value.x > 0.001 && uStart.value.y > 0.001);
  const up = uStart.value.clone().applyMatrix3(uTip.value);
  assert.ok(Math.abs(up.y) < 1e-9, "the start lies in the plane of the mouth");
});

test("one frame with a bad length does not stop an effect", () => {
  const flask = new RoundBottomFlask(250), steam = new Steam(flask);
  flask.volume = 130;
  steam.rate = 1;
  for (const seconds of [NaN, -1, ...Array(60).fill(1 / 60)]) steam.update(seconds);
  assert.ok(steam.visible);
  flask.volume = 0;
  for (let i = 0; i < 300; i++) steam.update(1 / 60);
  assert.ok(!steam.visible);
});
