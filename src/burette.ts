import { Group } from "three";
import { RED, RUBBER, WHITE } from "./materials.ts";
import { block, fineScale, glass, lettering, peg } from "./shapes.ts";
import { TipVessel } from "./tip-vessel.ts";
import { volumeBelow, type Profile } from "./volume.ts";

const MARKED = 50;
const TAP = 0.06;
const ZERO = 0.567;
/** Length of tube that holds 1 cm³, and the bore that makes it so. */
const PER_CM3 = 0.0092;
const BORE = Math.sqrt(1e-6 / (Math.PI * PER_CM3));
const TOP = ZERO + 0.04;

const INSIDE: Profile = [[0.0011, 0], [0.0024, 0.02], [0.0024, 0.069], [BORE, 0.084], [BORE, TOP]];
const TUBE: Profile = [
  [0.0042, 0.068], [0.0046, 0.071], [0.0077, 0.081], [0.0077, TOP - 0.002], [0.009, TOP + 0.003], [0.0086, TOP + 0.005], [0.0064, TOP],
  [0.0061, TOP - 0.004], [0.0061, 0.084], [0.0028, 0.072],
];
const JET: Profile = [[0.0013, 0], [0.0019, 0.0004], [0.0036, 0.02], [0.0036, 0.052], [0.0027, 0.052], [0.0026, 0.02], [0.0013, 0]];
const BARREL: Profile = [[0.0062, -0.012], [0.0078, -0.011], [0.0078, 0.011], [0.0062, 0.012]];

/** Volume below the last mark, which stays in when the reading is 50. */
const BELOW_SCALE = volumeBelow(INSIDE, ZERO - MARKED * PER_CM3);

function tapKey() {
  const key = block(0.044, 0.011, 0.0065, 0.003, WHITE), dot = peg(0.0017, 0.0006, 0.028, RED);
  key.position.z = 0.0245;
  dot.position.x = 0.016;
  return new Group().add(peg(0.0058, 0.046, 0.002, WHITE), peg(0.0074, 0.003, -0.014, RUBBER), peg(0.0078, 0.007, -0.019, RED, 10), key, dot);
}

/** A 50 cm³ burette with a scale every 0.1 cm³. Its origin is the tip of the jet. */
export class Burette extends TipVessel {
  private readonly tap = tapKey();

  constructor() {
    super(INSIDE, 0.5, 3);
    const barrel = glass(BARREL, 32);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.y = this.tap.position.y = TAP;
    this.build(glass(TUBE, 40), glass(JET, 20), barrel, this.tap, fineScale(MARKED, 0.0079, ZERO, ZERO - MARKED * PER_CM3),
      lettering(`${MARKED} cm³`, 0.008, ZERO + 0.024, 0.017, 1.5));
  }

  /** What the scale shows at the surface, in cm³. It counts down from the top, so 0 is full. */
  get reading() { return MARKED + BELOW_SCALE - this.volume; }
  set reading(cm3: number) { this.volume = MARKED + BELOW_SCALE - cm3; }

  /** How far the tap is turned, from 0 closed to 1. A small opening lets out single drops. */
  override get open() { return super.open; }
  override set open(share: number) {
    super.open = share;
    this.tap.rotation.z = super.open * (Math.PI / 2);
  }
}
