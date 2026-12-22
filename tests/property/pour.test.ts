import assert from "node:assert/strict";
import { test } from "node:test";
import { Color, Vector3 } from "three";
import "../canvas.ts";
import { Beaker, Burette, ConicalFlask, OpenVessel, Pipette, Pour, type Profile, type Vessel } from "../../src/index.ts";
import { between, forAll, seeded, type Random } from "./forall.ts";
import { isOutline, outline } from "./outlines.ts";

const SOURCES = [Beaker, ConicalFlask, Burette, Pipette];

interface Step { tilt: number; open: number; seconds: number; height: number }
interface Run { source: number; volume: number; scale: number; steps: Step[] }

const step = (random: Random): Step => ({
  tilt: random() < 0.3 ? 0 : between(random, -Math.PI, Math.PI),
  open: random() < 0.3 ? 0 : random(),
  seconds: random() < 0.1 ? [0, 1e-7, 5, 1e6][Math.floor(random() * 4)] : between(random, 0, 0.1),
  height: between(random, -0.3, 0.6),
});
const pouring = (random: Random): Run => ({
  source: Math.floor(random() * SOURCES.length),
  volume: between(random, 0, 1),
  scale: random() < 0.5 ? 1 : between(random, 0.01, 20),
  steps: Array.from({ length: Math.floor(between(random, 1, 40)) }, () => step(random)),
});
const valid = ({ source, volume, scale, steps }: Run) =>
  source in SOURCES && volume >= 0 && volume <= 1 && scale >= 0.01 && steps.every((s) => s.seconds >= 0);

function finite(...vessels: Vessel[]) {
  for (const v of vessels) {
    const numbers = [v.volume, v.level, v.outflow, ...v.outlet.toArray(), ...v.color.toArray()];
    assert.ok(numbers.every(Number.isFinite), `${v.constructor.name}: ${numbers}`);
    assert.ok(v.volume >= 0 && v.volume <= v.capacity && v.outflow >= 0, `volume ${v.volume}, outflow ${v.outflow}`);
  }
}

function apply(vessel: Vessel, { tilt, open, seconds, height }: Step, pour: Pour, scale: number) {
  vessel.rotation.z = tilt;
  vessel.position.y = height * scale;
  if ("open" in vessel) vessel.open = open;
  // A long step is many frames for someone, and one clamped frame for the pour.
  pour.update(seconds);
}

test("pouring keeps every cm³ and never gives a value that is not a number", () => {
  Math.random = seeded(2);
  forAll(1500, pouring, ({ source, volume, scale, steps }) => {
    const from = new SOURCES[source](), to = new OpenVessel(...BIG), pour = new Pour(from, to);
    from.scale.setScalar(scale);
    to.scale.setScalar(scale);
    from.volume = volume * from.capacity;
    const start = from.volume;
    for (const s of steps) {
      apply(from, s, pour, scale);
      finite(from, to);
      assert.ok(from.volume + to.volume <= start + 1e-6, `gained liquid: ${from.volume + to.volume} of ${start}`);
    }
    // Stop pouring and let the last drops land.
    from.rotation.z = 0;
    if ("open" in from) from.open = 0;
    for (let i = 0; i < 400 && pour.children.length > 2; i++) pour.update(0.1);
    assert.ok(Math.abs(from.volume + to.volume - start) < 1e-6, `${start} cm³ became ${from.volume} + ${to.volume}`);
  }, valid);
});

/** A jug that holds more than any source, so nothing is lost to overflow. */
const BIG: [Profile, Profile] = [[[0, 0], [0.06, 0], [0.06, 0.1]], [[0, 0], [0.062, 0], [0.062, 0.1]]];

test("any outline tips and turns without a value that is not a number", () => {
  forAll(1000, (random) => ({ inside: outline(random), tilt: between(random, -Math.PI, Math.PI), lean: between(random, -Math.PI, Math.PI), share: random() }),
    ({ inside, tilt, lean, share }) => {
      const vessel = new OpenVessel(inside, inside);
      vessel.volume = share * vessel.capacity;
      vessel.rotation.set(lean, lean, tilt);
      finite(vessel);
      vessel.tip(tilt, new Vector3(1, 2, 3));
      assert.ok(vessel.outlet.distanceTo(new Vector3(1, 2, 3)) < 1e-9);
    }, ({ inside, share }) => isOutline(inside) && share >= 0 && share <= 1);
});

test("received liquid is all accounted for", () => {
  forAll(2000, (random) => Array.from({ length: Math.floor(between(random, 1, 20)) }, () => between(random, -50, 120)), (amounts) => {
    const flask = new ConicalFlask();
    let want = 0;
    for (const amount of amounts) {
      flask.receive(amount, new Color("teal"));
      want = Math.min(flask.capacity, want + Math.max(0, amount));
      finite(flask);
      assert.ok(Math.abs(flask.volume - want) < 1e-9, `${flask.volume} is not ${want}`);
    }
  });
});

test("an amount that is not a number changes nothing", { todo: "bug: Vessel.receive(NaN) empties the vessel and spoils its colour" }, () => {
  const flask = new ConicalFlask();
  flask.volume = 50;
  flask.receive(NaN, new Color("teal"));
  finite(flask);
  assert.equal(flask.volume, 50);
});

for (const seconds of [NaN, -0.05])
  test(`a time step of ${seconds} moves no liquid`, { todo: `bug: Pour.update(${seconds}) changes volumes` }, () => {
    const from = new Beaker(), to = new ConicalFlask(), pour = new Pour(from, to);
    from.volume = 150;
    from.rotation.z = 1.2;
    pour.update(seconds);
    assert.deepEqual([from.volume, to.volume], [150, 0]);
  });
