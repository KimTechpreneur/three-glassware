import assert from "node:assert/strict";
import { test } from "node:test";
import { Color, Group, Vector3 } from "three";
import { Beaker, Burette, ConicalFlask, Funnel, OpenVessel, PetriDish, Pipette, Pour, SeparatingFunnel } from "../src/index.ts";

const near = (got: number, want: number, within: number) => assert.ok(Math.abs(got - want) <= within, `${got} is not ${want}`);

function run(pour: Pour, seconds: number) {
  for (let t = 0; t < seconds; t += 1 / 60) pour.update(1 / 60);
}

/** Just inside the near edge of a flask's mouth. */
const LIP = new Vector3(0.008, 0.16, 0);

/** A beaker whose lip is held over the mouth of a flask, tipped by `tilt` radians. */
function overFlask(volume: number, tilt = 0) {
  const beaker = new Beaker(), flask = new ConicalFlask();
  beaker.volume = volume;
  beaker.tip(tilt, LIP);
  return { beaker, flask, pour: new Pour(beaker, flask) };
}

/** A tap held over a flask. */
function overTap(open: number) {
  const burette = new Burette(), flask = new ConicalFlask();
  burette.position.y = 0.2;
  burette.reading = 0;
  burette.open = open;
  return { burette, flask, pour: new Pour(burette, flask) };
}

/** All the liquid there is. */
const total = ({ from, to, inFlight, spilled }: Pour) => from.volume + to.volume + inFlight + spilled;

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

test("a tipped beaker pours over its lip into the flask", () => {
  const { beaker, flask, pour } = overFlask(150, 1.2);
  run(pour, 10);
  assert.ok(beaker.volume > 1 && beaker.volume < 100);
  assert.equal(pour.spilled, 0);
  near(total(pour), 150, 1e-9);
  assert.ok(flask.volume > 50);
});

test("a time that is negative or not a number moves nothing", () => {
  for (const seconds of [NaN, -0.05]) {
    const { beaker, flask, pour } = overFlask(150, 1.2);
    pour.update(seconds);
    assert.deepEqual([beaker.volume, flask.volume], [150, 0]);
  }
});

test("the further it tips, the less it keeps", () => {
  const left = [0.9, 1.2, 1.5].map((tilt) => {
    const { beaker, pour } = overFlask(150, tilt);
    run(pour, 10);
    return beaker.volume;
  });
  assert.ok(left[0] > left[1] && left[1] > left[2]);
});

test("colours mix by volume", () => {
  const flask = new ConicalFlask();
  flask.color.set("#ffd400");
  flask.volume = 75;
  flask.receive(25, new Color("#1565c0"));
  assert.equal(flask.volume, 100);
  // Light goes through three parts of one and one part of the other.
  const yellow = new Color("#ffd400"), blue = new Color("#1565c0");
  near(flask.color.r, yellow.r ** 0.75 * blue.r ** 0.25, 1e-9);
  near(flask.color.g, yellow.g ** 0.75 * blue.g ** 0.25, 1e-9);
  near(flask.color.b, 0.002 ** 0.75 * blue.b ** 0.25, 1e-9);
  assert.ok(flask.color.g > flask.color.r && flask.color.g > flask.color.b, "yellow and blue give green");
});

test("water thins a colour out, and more of the same colour changes nothing", () => {
  const flask = new ConicalFlask(), red = new Color("#ff0000");
  flask.receive(5, red);
  flask.receive(5, red);
  assert.equal(flask.color.getHexString(), "ff0000");
  flask.receive(190, new Color("white"));
  assert.ok(flask.color.g > 0.7 && flask.color.g < 0.8);
});

test("a slow computer pours as fast as a quick one", () => {
  const landed = [1 / 60, 1 / 5, 1 / 2].map((frame) => {
    const { flask, pour } = overFlask(150, 1.2);
    for (let t = 0; t < 0.999; t += frame) pour.update(frame);
    return flask.volume;
  });
  assert.ok(landed[0] > 40);
  for (const volume of landed) near(volume, landed[0], landed[0] * 0.01);
});

test("a reset takes away what is in the air and the count of what was lost", () => {
  const { beaker, flask, pour } = overFlask(150, 1.2);
  run(pour, 0.3);
  pour.spilled = 3;
  assert.ok(pour.inFlight > 1);
  beaker.volume = flask.volume = 0;
  pour.reset();
  run(pour, 1);
  assert.deepEqual([pour.inFlight, pour.spilled, flask.volume], [0, 0, 0]);
  beaker.volume = 150;
  run(pour, 0.5);
  near(total(pour), 150, 1e-9);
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

test("a tap that is barely open lets out whole drops of about 0.05 cm³", () => {
  const { burette, flask, pour } = overTap(0.05), drops: number[] = [];
  pour.addEventListener("drop", ({ volume }) => drops.push(volume));
  run(pour, 3);
  burette.open = 0;
  run(pour, 1);
  assert.ok(drops.length >= 5 && drops.length <= 9, `${drops.length} drops`);
  assert.ok(drops.every((volume) => volume === drops[0] && volume > 0.04 && volume < 0.07), `${drops}`);
  near(flask.volume, drops.length * drops[0], 1e-9);
  near(burette.reading, flask.volume, 1e-9);
});

test("an open pipette drains completely and says so once", () => {
  const pipette = new Pipette(), flask = new ConicalFlask(), pour = new Pour(pipette, flask);
  let empties = 0;
  pipette.addEventListener("empty", () => empties++);
  pipette.position.y = 0.16;
  pipette.volume = 25;
  pipette.open = 1;
  run(pour, 12);
  assert.equal(pipette.volume, 0);
  assert.equal(empties, 1);
  near(flask.volume, 25, 1e-9);
});

test("a tap runs with the root of the height above it", () => {
  const { burette } = overTap(1);
  const flow = [0, 25, 50].map((reading) => {
    burette.reading = reading;
    return [burette.outflow, Math.sqrt(burette.level - burette.position.y)];
  });
  assert.ok(flow[0][0] > 2.8 && flow[0][0] <= 3);
  for (const [out, root] of flow) near(out / root, flow[0][0] / flow[0][1], 1e-9);
});

test("over a rim the flow grows from nothing with the head", () => {
  const beaker = new Beaker();
  beaker.rotation.z = 1;
  const kept = beaker["kept"], flows = Array.from({ length: 60 }, (_, i) => {
    beaker.volume = kept + i / 2;
    return [beaker.level - beaker.brim, beaker.outflow];
  }).filter(([head]) => head > 0.0004);
  assert.ok(flows.length > 20);
  for (let i = 1; i < flows.length; i++) assert.ok(flows[i][1] > flows[i - 1][1]);
  // A rim is wider where the head is higher, so the flow grows faster than over a straight weir, with its power of 1.5.
  const [low, high] = [flows[0], flows[flows.length - 1]], power = Math.log(high[1] / low[1]) / Math.log(high[0] / low[0]);
  assert.ok(power > 1.5 && power < 2.1, `power ${power}`);
});

test("the frame rate does not change how much is poured", () => {
  const poured = [10, 30, 60, 144].map((rate) => {
    const { beaker, pour } = overFlask(150, 1.2);
    for (let i = 0; i < rate; i++) pour.update(1 / rate);
    return 150 - beaker.volume;
  });
  for (const volume of poured) near(volume, poured[3], poured[3] * 0.03);
});

test("a vessel held upside down empties", () => {
  const { beaker, flask, pour } = overFlask(100, Math.PI);
  beaker.position.set(0, 0.4, 0);
  run(pour, 10);
  assert.equal(beaker.volume, 0);
  near(flask.volume + pour.spilled, 100, 1e-9);
});

test("a rounding error does not hold a film back", () => {
  const vessel = new OpenVessel([[0, 0.002], [0.028, 0.002], [0.028, 0.05], [0.03, 0.06]], [[0, 0], [0.03, 0], [0.032, 0.06], [0.03, 0.06]]);
  vessel.volume = 100;
  vessel.rotation.z = Math.PI;
  for (let i = 0; i < 600; i++) vessel.drain(1 / 60);
  assert.equal(vessel.volume, 0);
});

test("the mouth catches what falls over it and nothing beside it", () => {
  const flask = new ConicalFlask(), bench = new Group().add(flask), [radius, top] = flask["mouth"];
  bench.position.set(1, 2, 3);
  bench.scale.setScalar(4);
  const catches = (x: number, y: number, z = 0) => flask.catches(bench.localToWorld(new Vector3(x, y, z)));
  assert.ok(catches(0, top) && catches(radius * 0.98, top + 0.1) && catches(0, 0.02));
  assert.ok(!catches(radius * 1.02, top) && !catches(0, top + 0.1, -radius * 1.02) && !catches(0, -0.01) && !catches(0.06, 0.05));
  // Leaning, it still catches what falls straight down onto its mouth.
  flask.rotation.z = 0.5;
  const mouth = bench.worldToLocal(flask.getMouth(new Vector3()));
  assert.ok(catches(mouth.x, mouth.y + 0.2) && !catches(mouth.x + radius, mouth.y + 0.2) && !catches(mouth.x - radius, mouth.y + 0.2));
  flask.rotation.z = Math.PI;
  assert.ok(!catches(0, 1) && !catches(0, -1));
});

test("liquid that misses the mouth leaves the source and does not arrive", () => {
  const { burette, flask, pour } = overTap(1);
  burette.position.x = 0.05;
  run(pour, 2);
  burette.open = 0;
  run(pour, 1);
  assert.equal(flask.volume, 0);
  assert.ok(pour.spilled > 5);
  near(pour.spilled, burette.reading, 1e-9);
});

test("what does not fit is handed back and runs over", () => {
  const { burette, flask, pour } = overTap(1);
  flask.volume = flask.capacity - 1;
  assert.equal(flask.receive(0.25, flask.color), 0);
  near(flask.receive(1, flask.color), 0.25, 1e-9);
  run(pour, 2);
  assert.equal(flask.volume, flask.capacity);
  near(pour.spilled + pour.inFlight, burette.reading, 1e-9);
  assert.ok(pour.spilled > 4);
});

/** Ways to use a pour. Each changes the scene as time goes on. */
const cases: Record<string, () => { pour: Pour; frame?: number; act?: (t: number) => void }> = {
  tipping() {
    const { beaker, pour } = overFlask(150);
    return { pour, act: (t) => beaker.tip(1.3 * Math.sin(t) ** 2, LIP) };
  },
  dripping: () => ({ pour: overTap(0.05).pour }),
  "turning a tap"() {
    const { burette, pour } = overTap(0);
    return { pour, act: (t) => { burette.open = Math.sin(5 * t) ** 4; } };
  },
  missing() {
    const { beaker, pour } = overFlask(150, 1.2);
    return { pour, act: (t) => { beaker.position.z = 0.1 * Math.sin(2 * t); } };
  },
  overflowing() {
    const { flask, pour } = overFlask(200, 1.4);
    flask.volume = flask.capacity - 20;
    return { pour };
  },
  "more than a second of liquid in the air"() {
    const { burette, pour } = overTap(1);
    burette.position.y = 9;
    return { pour };
  },
  "a fast screen, and a tap that opens and closes"() {
    const { burette, pour } = overTap(0);
    return { pour, frame: 1 / 250, act: (t) => { burette.open = Math.sin(9 * t) > 0 ? 1 : 0; } };
  },
  "a page that is hidden now and then": () => ({ pour: overFlask(150, 1.2).pour, frame: 1000 }),
  "scaled and moved parents"() {
    const { beaker, flask, pour } = overFlask(150, 1.2), bench = new Group().add(beaker, flask, pour);
    bench.scale.setScalar(7);
    return { pour, act: (t) => { bench.position.set(Math.sin(t), t, 0); bench.rotation.y = t; } };
  },
};
for (const [name, make] of Object.entries(cases)) test(`no liquid is made or lost: ${name}`, () => {
  const { pour, frame = 1 / 60, act } = make(), before = total(pour);
  let moved = 0;
  for (let i = 0; i < 400; i++) {
    const had = pour.from.volume;
    act?.(i / 60);
    pour.update(frame);
    moved += had - pour.from.volume;
    near(total(pour), before, 1e-9);
  }
  assert.ok(moved > 0.3);
});

test("no liquid is lost or made when the vessel below changes while it falls", () => {
  const beaker = new Beaker(), flask = new ConicalFlask(), dish = new PetriDish(), pour = new Pour(beaker, flask);
  beaker.volume = 200;
  beaker.rotation.z = 1.2;
  beaker.position.set(0.02, 0.2, 0);
  // Nearly full, so that some runs over as well.
  dish.volume = dish.capacity - 5;
  const total = () => beaker.volume + flask.volume + dish.volume + pour.inFlight + pour.spilled, before = total();
  let swaps = 0;
  for (let i = 0; i < 240; i++) {
    if (i % 40 === 39) {
      assert.ok(pour.inFlight > 0.1, `${pour.inFlight} in the air at swap ${swaps}`);
      pour.to = pour.to === flask ? dish : flask;
      swaps++;
    }
    const next = pour.to;
    // The new one takes the place of the other.
    for (const vessel of [flask, dish]) vessel.position.x = vessel === next ? -0.09 : 1;
    pour.update(1 / 60);
    assert.ok(Math.abs(total() - before) < 1e-9, `${total() - before} after ${i} steps`);
  }
  assert.ok(swaps === 6 && flask.volume > 1 && pour.spilled > 1, `${flask.volume} and ${pour.spilled}`);
});

test("an idle pour leaves the ripples of another one alone", () => {
  const { flask, pour } = overFlask(150, 1.2), idle = new Pour(new Burette(), flask);
  let strength = 0;
  flask.ripple = (_radius, given) => { strength = given; };
  for (let i = 0; i < 30; i++) {
    pour.update(1 / 60);
    idle.update(1 / 60);
  }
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
