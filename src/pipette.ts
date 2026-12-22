import { Mesh } from "three";
import { RED, RUBBER } from "./materials.ts";
import { glass, hoop, lettering, turned } from "./shapes.ts";
import { TipVessel } from "./tip-vessel.ts";
import { levelOf, type Profile } from "./volume.ts";

const MARKED = 25;
const INSIDE: Profile = [
  [0.0007, 0], [0.0019, 0.024], [0.0019, 0.134], [0.0036, 0.141], [0.0094, 0.156], [0.0097, 0.161], [0.0097, 0.213], [0.0092, 0.219], [0.0036, 0.233],
  [0.0019, 0.24], [0.0019, 0.389],
];
const WALL: Profile = [
  [0.0009, 0], [0.0016, 0.0005], [0.0027, 0.024], [0.0027, 0.134], [0.0045, 0.141], [0.0102, 0.155], [0.0105, 0.16], [0.0105, 0.214], [0.01, 0.22],
  [0.0045, 0.233], [0.0027, 0.24], [0.0027, 0.404],
];
const FILLER: Profile = [
  [0.0034, 0.389], [0.0055, 0.39], [0.0055, 0.402], [0.0042, 0.406], [0.0095, 0.415], [0.0142, 0.43], [0.0152, 0.444], [0.0138, 0.459], [0.0085, 0.473],
  [0.0045, 0.478], [0.0045, 0.489], [0.0062, 0.492], [0.0058, 0.497], [0, 0.498],
];

/** A 25 cm³ pipette with a rubber filler. Its origin is the tip. */
export class Pipette extends TipVessel {
  constructor() {
    super(INSIDE, 0.5, 5);
    this.add(glass(WALL, 32), hoop(0.0028, 0.00035, levelOf(INSIDE, MARKED), RUBBER), lettering(`${MARKED} cm³`, 0.0106, 0.187, 0.024, 1.9),
      new Mesh(turned(FILLER, 36), RED));
  }
}
