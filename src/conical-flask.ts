import { OpenVessel } from "./open-vessel.ts";
import { glass, graduations } from "./shapes.ts";
import { levelOf, type Profile } from "./volume.ts";

const INSIDE: Profile = [[0, 0.004], [0.0385, 0.004], [0.0125, 0.099], [0.0125, 0.1405]];
const WALL: Profile = [
  [0, 0.0015], [0.034, 0.0012], [0.0375, 0], [0.041, 0.0035], [0.0412, 0.007], [0.0395, 0.012], [0.0152, 0.099], [0.0142, 0.107], [0.0142, 0.134],
  [0.0158, 0.138], [0.018, 0.1395], [0.0182, 0.142], [0.0165, 0.1435], [0.0135, 0.141], [0.0127, 0.134], [0.0127, 0.106], [0.0136, 0.0985],
  [0.0383, 0.0105], [0.0376, 0.0055], [0.034, 0.004], [0, 0.004],
];

/** A conical flask marked to 150 cm³. It pours in any direction. */
export class ConicalFlask extends OpenVessel {
  constructor() {
    super(INSIDE, 0.08, [0.0175, 0.143]);
    this.add(glass(WALL, 72), graduations([50, 75, 100, 125, 150], (volume) => levelOf(INSIDE, volume), [0.0194, 0.082], [0.0388, 0.011], 1.5));
  }
}
