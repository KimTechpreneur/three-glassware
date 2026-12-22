// One line per picture: a name, and what stands in it.
import { Vector3, type Object3D } from "three";
import { Beaker, Burette, ConicalFlask, OpenVessel, Pipette, Pour, type Profile, type Vessel } from "../../src/index.ts";

export interface Case { objects: Object3D[]; step?(seconds: number): void }

const TUBE: [Profile, Profile] = [
  [[0, 0.002], [0.008, 0.008], [0.008, 0.12]],
  [[0, 0], [0.009, 0.007], [0.009, 0.12], [0.008, 0.12], [0.008, 0.008], [0, 0.002]],
];

function holding(vessel: Vessel, volume: number, tilt = 0): Case {
  vessel.volume = volume;
  vessel.color.set("#0b4f8a");
  vessel.rotation.z = tilt;
  return { objects: [vessel] };
}

/** Liquid on its way from `from` into a flask below it. */
function into(from: Vessel, volume: number, set: (from: Vessel, lip: Vector3) => void): Case {
  const flask = new ConicalFlask(), pour = new Pour(from, flask);
  holding(from, volume);
  flask.volume = 40;
  set(from, new Vector3(0, 0.2, 0));
  return { objects: [from, flask, pour], step: (seconds) => pour.update(seconds) };
}

const tip = (angle: number) => (from: Vessel, lip: Vector3) => (from as OpenVessel).tip(angle, lip);
const open = (share: number) => (from: Vessel, lip: Vector3) => {
  from.position.copy(lip);
  (from as Burette | Pipette).open = share;
};

export const CASES: Record<string, () => Case> = {
  "beaker-empty": () => holding(new Beaker(), 0),
  "beaker-part": () => holding(new Beaker(), 100),
  "beaker-full": () => holding(new Beaker(), 200),
  "beaker-tipped": () => holding(new Beaker(), 80, 0.7),
  "beaker-pouring": () => into(new Beaker(), 150, tip(1.15)),
  "flask-empty": () => holding(new ConicalFlask(), 0),
  "flask-part": () => holding(new ConicalFlask(), 75),
  "flask-full": () => holding(new ConicalFlask(), 150),
  "flask-tipped": () => holding(new ConicalFlask(), 60, 0.8),
  "flask-pouring": () => into(new ConicalFlask(), 130, tip(1.45)),
  "burette-empty": () => holding(new Burette(), 0),
  "burette-part": () => holding(new Burette(), 30),
  "burette-full": () => holding(new Burette(), 60),
  "burette-dripping": () => into(new Burette(), 50, open(0.1)),
  "burette-running": () => into(new Burette(), 50, open(1)),
  "pipette-empty": () => holding(new Pipette(), 0),
  "pipette-full": () => holding(new Pipette(), 25),
  "pipette-running": () => into(new Pipette(), 25, open(1)),
  "custom-part": () => holding(new OpenVessel(...TUBE), 12),
};
