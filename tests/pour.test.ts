import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, Color, Group, Vector3 } from "three";
import "./canvas.ts";
import { Beaker, Burette, ConicalFlask, Funnel, Pipette, Pour, SeparatingFunnel } from "../src/index.ts";

const near = (got: number, want: number, within: number) => assert.ok(Math.abs(got - want) <= within, `${got} is not ${want}`);

function run(pour: Pour, seconds: number) {
  for (let t = 0; t < seconds; t += 1 / 60) pour.update(1 / 60);
}

/** A beaker held over a flask. */
function overFlask(volume: number) {
  const beaker = new Beaker(), flask = new ConicalFlask();
  beaker.position.set(0.05, 0.2, 0);
  beaker.volume = volume;
  return { beaker, flask, pour: new Pour(beaker, flask) };
}

test("a vessel cannot hold less than nothing or more than its capacity", () => {
  const beaker = new Beaker();
  beaker.volume = -5;
  assert.equal(beaker.volume, 0);
  beaker.volume = 9999;
  assert.equal(beaker.volume, beaker.capacity);
  assert.ok(beaker.capacity > 200);
});

test("the level follows the vessel's place and scale", () => {
  const beaker = new Beaker();
  beaker.volume = 100;
  const height = beaker.level;
  beaker.position.y = 2;
  near(beaker.level, 2 + height, 1e-9);
  beaker.scale.setScalar(10);
  near(beaker.level, 2 + height * 10, 1e-9);
});

test("an upright beaker keeps its liquid", () => {
  const { beaker, flask, pour } = overFlask(150);
  run(pour, 5);
  assert.equal(beaker.volume, 150);
  assert.equal(flask.volume, 0);
});

test("a tipped beaker pours over its lip and nothing is lost", () => {
  const { beaker, flask, pour } = overFlask(150);
  beaker.rotation.z = 1.2;
  assert.ok(beaker.outlet.x < beaker.position.x);
  run(pour, 10);
  assert.ok(beaker.volume > 1 && beaker.volume < 100);
  near(beaker.volume + flask.volume, 150, 1e-6);
});

test("the further it tips, the less it keeps", () => {
  const left = [0.9, 1.2, 1.5].map((tilt) => {
    const { beaker, pour } = overFlask(150);
    beaker.rotation.z = tilt;
    run(pour, 10);
    return beaker.volume;
  });
  assert.ok(left[0] > left[1] && left[1] > left[2]);
});

test("colours mix by volume", () => {
  const flask = new ConicalFlask();
  flask.color.set("#ff0000");
  flask.volume = 75;
  flask.receive(25, new Color("#0000ff"));
  near(flask.color.r, 0.75, 1e-9);
  near(flask.color.b, 0.25, 1e-9);
  assert.equal(flask.volume, 100);
});

test("an empty vessel takes the colour that is poured in", () => {
  const flask = new ConicalFlask(), teal = new Color("teal");
  flask.receive(10, teal);
  for (const part of ["r", "g", "b"] as const) near(flask.color[part], teal[part], 1e-9);
});

test("a burette is full at 0 and has run 50 cm³ at 50", () => {
  const burette = new Burette();
  burette.reading = 0;
  const full = burette.volume;
  burette.reading = 50;
  near(full - burette.volume, 50, 1e-9);
});

test("equal volumes take equal lengths of the burette scale", () => {
  const burette = new Burette(), at = (reading: number) => {
    burette.reading = reading;
    return burette.level;
  };
  near(at(0) - at(10), 0.102, 1e-5);
  near(at(40) - at(50), 0.102, 1e-5);
});

test("a tap that is barely open lets out whole drops", () => {
  const burette = new Burette(), flask = new ConicalFlask(), pour = new Pour(burette, flask);
  burette.position.y = 0.2;
  burette.reading = 10;
  burette.open = 0.05;
  run(pour, 3);
  burette.open = 0;
  run(pour, 1);
  const drops = flask.volume / 0.05;
  near(drops, Math.round(drops), 1e-6);
  assert.ok(drops >= 7 && drops <= 9, `${drops} drops`);
  near(burette.reading, 10 + flask.volume, 1e-9);
});

test("an open pipette drains completely", () => {
  const pipette = new Pipette(), flask = new ConicalFlask(), pour = new Pour(pipette, flask);
  pipette.position.y = 0.1;
  pipette.volume = 25;
  pipette.open = 1;
  run(pour, 6);
  assert.equal(pipette.volume, 0);
  near(flask.volume, 25, 1e-9);
});

test("the stream starts at the outlet inside a moved group", () => {
  const { beaker, flask, pour } = overFlask(150), bench = new Group();
  bench.position.x = 2;
  bench.add(beaker, flask, pour);
  beaker.rotation.z = 1.2;
  pour.update(1 / 60);
  bench.updateMatrixWorld();
  near(new Box3().setFromObject(pour.children[0]).distanceToPoint(beaker.outlet), 0, 0.005);
});

test("an idle pour leaves the ripples of another one alone", () => {
  const { beaker, flask, pour } = overFlask(150), idle = new Pour(new Burette(), flask);
  let strength = 0;
  flask.ripple = (_radius, given) => { strength = given; };
  beaker.rotation.z = 1.2;
  pour.update(1 / 60);
  idle.update(1 / 60);
  assert.ok(strength > 0);
});

test("liquid runs through a funnel into the flask below", () => {
  const beaker = new Beaker(), funnel = new Funnel(), flask = new ConicalFlask(), into = new Pour(beaker, funnel), out = new Pour(funnel, flask);
  funnel.position.y = 0.1;
  beaker.volume = 150;
  beaker.tip(1.2, new Vector3(0, 0.24, 0));
  let most = 0;
  for (let t = 0; t < 20; t += 1 / 60) {
    into.update(1 / 60);
    out.update(1 / 60);
    most = Math.max(most, funnel.volume);
  }
  assert.ok(most > 1 && most < funnel.capacity);
  assert.equal(funnel.volume, 0);
  near(flask.volume + beaker.volume, 150, 1e-6);
});

test("a separating funnel needs an open tap and an open top", () => {
  const funnel = new SeparatingFunnel();
  funnel.volume = 200;
  assert.equal(funnel.outflow, 0);
  funnel.open = 1;
  assert.ok(funnel.outflow > 1);
  funnel.closed = true;
  assert.equal(funnel.outflow, 0);
  assert.equal(funnel.clone().closed, true);
});
