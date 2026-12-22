import { OpenVessel } from "./open-vessel.ts";
import { graduations } from "./shapes.ts";
import { levelOf, type Profile } from "./volume.ts";

const INSIDE: Profile = [[0, 0.0035], [0.0302, 0.0035], [0.0302, 0.08]];
const WALL: Profile = [
  [0, 0.0012], [0.028, 0.001], [0.0305, 0], [0.0322, 0.004], [0.0322, 0.077], [0.0345, 0.0805], [0.0348, 0.082], [0.0335, 0.0828],
  [0.0305, 0.0785], [0.0304, 0.0055], [0.028, 0.0034],
];

/** A 200 cm³ beaker. Its pouring lip points along -x, so a positive `rotation.z` tips it forward. */
export class Beaker extends OpenVessel {
  constructor() {
    super(INSIDE, WALL, { length: 0.0085, depth: 0.017, halfWidth: 0.42 });
    this.build(graduations([50, 100, 150, 200], (volume) => levelOf(INSIDE, volume), [0.0325, 0.077], [0.0325, 0.008], 1.7));
  }
}
