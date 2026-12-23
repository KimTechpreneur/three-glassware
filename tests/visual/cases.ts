// One line per picture: a name, and what stands in it.
import { Vector3, type Object3D } from "three";
import {
  Beaker, Bubbles, BunsenBurner, Burette, ConicalFlask, Dropper, Flame, Funnel, Hotplate, MeasuringCylinder, OpenVessel, PetriDish, Pipette, Pour, Precipitate,
  ReagentBottle, RoundBottomFlask, SeparatingFunnel, Shade, Solution, Stand, Steam, TestTube, TestTubeRack, Tripod, VolumetricFlask, WatchGlass, type Profile, type Vessel,
} from "../../src/index.ts";

/** `framed` fills the picture. Streams, shades and effects go in `around`, since they have no fixed size. */
export interface Case { framed: Object3D[]; around?: Object3D[]; step?(seconds: number): void }

interface Moving extends Object3D { update(seconds: number): void }

const TUBE: [Profile, Profile] = [
  [[0, 0.002], [0.008, 0.008], [0.008, 0.12]],
  [[0, 0], [0.009, 0.007], [0.009, 0.12], [0.008, 0.12], [0.008, 0.008], [0, 0.002]],
];

const BLUE = "#0b4f8a";

/** A vessel this full, from 0 to 1. */
function holding(vessel: Vessel, share: number, tilt = 0): Case {
  vessel.volume = share * vessel.capacity;
  vessel.color.set(BLUE);
  vessel.rotation.z = tilt;
  return { framed: [vessel] };
}

/** The same, upright on a bench. */
const standing = (vessel: Vessel, share: number): Case => ({ ...holding(vessel, share), around: [new Shade(vessel)] });

const moving = (framed: Object3D[], around: Moving[]): Case => ({ framed, around, step: (seconds) => { for (const part of around) part.update(seconds); } });

/** Liquid on its way from `from` into a flask below it. */
function into(from: Vessel, share: number, set: (from: Vessel) => void): Case {
  const flask = new ConicalFlask();
  holding(from, share);
  flask.volume = 60;
  set(from);
  return moving([from, flask], [new Pour(from, flask)]);
}

const tip = (angle: number) => (from: Vessel) => (from as OpenVessel).tip(angle, new Vector3(0.012, 0.16, 0));
const open = (share: number) => (from: Vessel) => {
  from.position.y = 0.16;
  (from as Burette | Pipette).open = share;
};

function boiling(): Case {
  const burner = new BunsenBurner(), flask = new RoundBottomFlask(), bubbles = new Bubbles(flask), steam = new Steam(flask), flame = new Flame();
  flask.position.y = 0.2;
  flask.volume = 130;
  flame.position.copy(burner.flame);
  flame.roof = flask;
  flame.air = burner.gas = bubbles.rate = steam.rate = 1;
  return moving([burner, flask], [bubbles, steam, flame]);
}

function reacting(): Case {
  const beaker = new Beaker();
  beaker.contents = new Solution({ CuSO4: 0.1 }, 80);
  const solid = new Precipitate(beaker);
  solid.update(0);
  beaker.contents = new Solution({ CuSO4: 0.05, NaOH: 0.1 }, 160);
  return moving([beaker], [solid]);
}

function titration(): Case {
  const stand = new Stand(), burette = new Burette(), flask = new ConicalFlask();
  holding(burette, 0.8);
  flask.position.y = stand.top;
  flask.volume = 60;
  stand.hold(burette, 0.17);
  stand.add(flask);
  return { framed: [stand], around: [new Shade(stand), new Shade(flask)] };
}

function held<T extends Hotplate | Tripod>(gear: T, item: Vessel): Case {
  holding(item, 0.4);
  gear.hold(item);
  return { framed: [gear], around: [new Shade(gear), new Shade(item)] };
}

function rack(): Case {
  const wood = new TestTubeRack(), shades = [new Shade(wood)];
  for (let place = 0; place < 6; place++) {
    const tube = new TestTube();
    holding(tube, (place + 1) / 8);
    wood.hold(tube, place);
    shades.push(new Shade(tube));
  }
  return { framed: [wood], around: shades };
}

/** A tube of blue liquid that stands in a beaker of water. */
function bathed(): Case {
  const bath = new Beaker(), tube = new TestTube();
  holding(tube, 0.6);
  tube.position.set(0.01, 0.004, 0.01);
  bath.volume = 150;
  return { framed: [bath, tube], around: [new Shade(bath)] };
}

function stoppered(): Case {
  const bottle = new ReagentBottle();
  bottle.closed = true;
  return standing(bottle, 0.6);
}

export const CASES: Record<string, () => Case> = {
  "beaker-empty": () => standing(new Beaker(), 0),
  "beaker-part": () => standing(new Beaker(), 0.4),
  "beaker-full": () => standing(new Beaker(), 0.8),
  "beaker-tipped": () => holding(new Beaker(), 0.25, 0.7),
  "beaker-pouring": () => into(new Beaker(), 0.5, tip(1.2)),
  "flask-empty": () => standing(new ConicalFlask(), 0),
  "flask-part": () => standing(new ConicalFlask(), 0.4),
  "flask-full": () => standing(new ConicalFlask(), 0.9),
  "flask-tipped": () => holding(new ConicalFlask(), 0.4, 1.05),
  "flask-pouring": () => into(new ConicalFlask(), 0.6, tip(1.5)),
  "round-flask": () => standing(new RoundBottomFlask(), 0.4),
  "round-flask-tipped": () => holding(new RoundBottomFlask(), 0.4, 0.9),
  "volumetric-flask": () => standing(new VolumetricFlask(), 0.8),
  "cylinder": () => standing(new MeasuringCylinder(), 0.5),
  "test-tube": () => standing(new TestTube(), 0.5),
  "test-tube-tipped": () => holding(new TestTube(), 0.4, 1.2),
  "test-tube-in-water": bathed,
  "bottle-closed": stoppered,
  "burette-empty": () => holding(new Burette(), 0),
  "burette-part": () => holding(new Burette(), 0.5),
  "burette-dripping": () => into(new Burette(), 0.8, open(0.1)),
  "burette-running": () => into(new Burette(), 0.8, open(1)),
  "pipette-empty": () => holding(new Pipette(), 0),
  "pipette-full": () => holding(new Pipette(), 1),
  "pipette-running": () => into(new Pipette(), 1, open(1)),
  "dropper": () => holding(new Dropper(), 0.7),
  "funnel": () => holding(new Funnel(), 0.5),
  "separating-funnel": () => holding(new SeparatingFunnel(), 0.5),
  "petri-dish": () => standing(new PetriDish(), 0.4),
  "watch-glass": () => standing(new WatchGlass(), 0.5),
  "custom-part": () => standing(new OpenVessel(...TUBE), 0.5),
  "gear-titration": titration,
  "gear-tripod": () => held(new Tripod(), new Beaker()),
  "gear-hotplate": () => held(new Hotplate(), new ConicalFlask()),
  "gear-rack": rack,
  "effect-boiling": boiling,
  "effect-solid": reacting,
};
