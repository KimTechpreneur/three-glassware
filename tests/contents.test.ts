import assert from "node:assert/strict";
import { test } from "node:test";
import { Color, Scene, Vector3 } from "three";
import { Beaker, Burette, ConicalFlask, Pour, Solution, type Contents, type Vessel } from "../src/index.ts";

const near = (got: number, want: number, within = 1e-9) => assert.ok(Math.abs(got - want) <= within, `${got} is not ${want}`);

/** Red salt water, about the simplest contents there can be. */
class Brine implements Contents {
  volume: number;
  /** Grams in a cm³. */
  strength: number;
  constructor(volume: number, strength: number) {
    this.volume = volume;
    this.strength = strength;
  }
  add(more: Brine | number) {
    const [volume, strength] = typeof more === "number" ? [more, 0] : [more.volume, more.strength], sum = this.volume + volume;
    if (sum) this.strength = (this.strength * this.volume + strength * volume) / sum;
    this.volume = sum;
    return this;
  }
  take(cm3: number) {
    this.volume -= cm3;
    return new Brine(cm3, this.strength);
  }
  clone() { return new Brine(this.volume, this.strength); }
  color(cm: number): [number, number, number] {
    const light = Math.exp(-this.strength * cm);
    return [1, light, light];
  }
  cloudiness(cm: number) { return 1 - this.color(cm)[1]; }
}
const salt = ({ contents }: Vessel) => (contents ? contents.volume * (contents as Brine).strength : 0);

test("contents set the volume and the colour, and a change of volume keeps their strength", () => {
  const beaker = new Beaker(), brine = beaker.contents = new Brine(100, 0.2);
  assert.equal(beaker.volume, 100);
  assert.ok(beaker.color.r === 1 && beaker.color.g < 0.5);
  near(beaker.cloud, 1 - beaker.color.g);
  beaker.volume = 50;
  assert.deepEqual([brine.volume, brine.strength], [50, 0.2]);
  beaker.contents = undefined;
  assert.deepEqual([beaker.volume, beaker.cloud], [50, 0]);
});

test("plain coloured liquid has no contents and mixes by colour", () => {
  const { beaker, flask, pour } = overFlask();
  beaker.color.set("black");
  flask.volume = 20;
  flask.color.set("white");
  for (let i = 0; i < 60; i++) pour.update(1 / 60);
  assert.deepEqual([beaker.contents, flask.contents], [undefined, undefined]);
  near(flask.color.r, 0.002 ** (1 - 20 / flask.volume));
});

test("a solution that is changed in the glass shows it", () => {
  const flask = new ConicalFlask(100), base = new Solution({ NaOH: 0.1 }, 25);
  flask.contents = base;
  const clear = flask.color.g;
  base.drip("phenolphthalein");
  near(flask.volume, 25.15);
  assert.ok(clear > 0.9 && flask.color.g < 0.3);
  base.add(50);
  near(flask.volume, 75.15);
  // It cannot hold more than fits, and then neither does the solution.
  base.add(500);
  near(flask.volume, flask.capacity);
  near(base.volume, flask.capacity);
});

test("a swap of equal volumes shows too", () => {
  const beaker = new Beaker(), mix = new Solution({ HCl: 0.01 }, 50).drip("phenolphthalein");
  beaker.contents = mix;
  const { volume } = beaker, clear = beaker.color.g;
  mix.take(20);
  mix.add(new Solution({ NaOH: 1 }, 20));
  near(beaker.volume, volume);
  assert.ok(clear > 0.9 && beaker.color.g < 0.5);
});

test("a changed solution shows when the scene is drawn, though nobody asks for the volume", () => {
  const flask = new ConicalFlask(100), base = new Solution({ NaOH: 0.1 }), scene = new Scene().add(flask);
  flask.contents = base;
  const liquid = flask.children.find((part) => !part.visible)!;
  // What a renderer does first in every frame.
  base.add(new Solution({ NaOH: 0.1 }, 25));
  scene.updateMatrixWorld();
  assert.equal(liquid.visible, true);
  const low = flask.level;
  base.drip("phenolphthalein");
  assert.ok(flask.color.g < 0.3);
  base.add(50);
  assert.ok(flask.level > low + 0.005);
});

test("contents and plain water mix either way round", () => {
  const one = new Beaker(), other = new Beaker(), brine = new Brine(50, 0.2);
  one.volume = 50;
  one.receive(50, new Color(), brine);
  other.contents = brine.clone();
  other.receive(50, new Color());
  for (const vessel of [one, other]) {
    near(vessel.contents!.volume, 100);
    near(salt(vessel), 10);
  }
  assert.equal(brine.volume, 50);
});

test("a full vessel keeps the mixture it has room for", () => {
  const beaker = new Beaker();
  beaker.contents = new Brine(beaker.capacity, 0);
  near(beaker.receive(10, new Color(), new Brine(10, 0.2)), 10);
  near(beaker.contents.volume, beaker.capacity);
  near(salt(beaker), (2 * beaker.capacity) / (beaker.capacity + 10));
});

test("a clone has contents of its own", () => {
  const beaker = new Beaker(), brine = beaker.contents = new Brine(50, 0.2), copy = beaker.clone();
  copy.receive(50, new Color());
  assert.deepEqual([brine.volume, brine.strength, beaker.clone().cloud], [50, 0.2, beaker.cloud]);
  near(copy.contents!.volume, 100);
});

test("a pour carries what the liquid is made of, also when it changes on the way", () => {
  const { beaker, flask, pour } = overFlask(), brine = beaker.contents = new Brine(150, 0.2);
  let i = 0;
  for (; i < 15; i++) pour.update(1 / 60);
  assert.ok(pour.inFlight > 1);
  // What is in the air by now stays as salty as it was.
  const airborne = pour.inFlight * 0.2 + salt(flask), left = beaker.volume;
  brine.strength = 0.1;
  for (; i < 300; i++) pour.update(1 / 60);
  assert.equal(pour.spilled, 0);
  near(salt(flask) + pour.inFlight * 0.1, airborne + (left - beaker.volume) * 0.1, 1e-6);
  near(flask.contents!.volume, flask.volume);
});

test("a pour forgets what it carried once all of it has landed", () => {
  const { beaker, flask, pour } = overFlask(), run = () => { for (let i = 0; i < 60; i++) pour.update(1 / 60); };
  beaker.contents = new Brine(150, 0.2);
  run();
  beaker.tip(0, LIP);
  run();
  beaker.contents = flask.contents = undefined;
  beaker.volume = 150;
  beaker.tip(1.2, LIP);
  run();
  assert.ok(pour.inFlight > 0);
  assert.equal(flask.contents, undefined);
});

test("drops carry what they are made of", () => {
  const burette = new Burette(), beaker = new Beaker(), pour = new Pour(burette, beaker), water = beaker.contents = new Brine(50, 0);
  burette.contents = new Brine(50, 0.2);
  burette.position.y = 0.17;
  burette.open = 0.05;
  let landed = 0;
  pour.addEventListener("drop", ({ volume }) => near(salt(beaker), 0.2 * (landed += volume)));
  for (let i = 0; i < 300; i++) pour.update(1 / 60);
  assert.ok(landed > 0.1);
  assert.equal(beaker.contents, water);
});

const LIP = new Vector3(0.008, 0.16, 0);

/** A tipped beaker of 150 cm³ whose lip is over the mouth of a flask. */
function overFlask() {
  const beaker = new Beaker(), flask = new ConicalFlask();
  beaker.volume = 150;
  beaker.tip(1.2, LIP);
  return { beaker, flask, pour: new Pour(beaker, flask) };
}
