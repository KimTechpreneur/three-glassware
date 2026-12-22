import { remembered } from "./item.ts";
import { COARSE, outline, rolledRim } from "./outline.ts";
import { Print } from "./print.ts";
import { glass } from "./shapes.ts";
import { TapItem } from "./tap-item.ts";
import { volumeBelow } from "./volume.ts";

const MARKED = 50;
/** Length of tube that holds 1 mL, and the bore that makes it so. ISO 385 wants the whole scale 500 to 600 mm long. */
const PER_ML = 0.0102;
const BORE = Math.sqrt(1e-6 / (Math.PI * PER_ML));
const TAP = 0.062;
const LAST = 0.127;
const ZERO = LAST + MARKED * PER_ML;
const TOP = ZERO + 0.055;
const THICK = 0.0011;

const INSIDE = outline([[0.0006, 0], [0.0012, 0.012], [0.0012, 0.0715], [BORE, 0.088, 0.008], [BORE, TOP - 0.004]], COARSE);
/** Volume below the last mark, which stays in when the reading is 50. */
const BELOW_SCALE = volumeBelow(INSIDE, LAST);

const design = remembered(() => {
  const rim = rolledRim(BORE + THICK, TOP, THICK);
  const wall = outline([
    [0.0018, 0.0685], [0.0042, 0.0685], [0.0042, 0.0745, 0.004], [BORE + THICK, 0.087, 0.009], ...rim.outer, ...rim.inner.reverse(), [BORE, 0.0885, 0.008],
    [0.0018, 0.075, 0.004], [0.0018, 0.0685],
  ]);
  const jet = outline([
    [0.0014, 0.055], [0.0014, 0.012], [0.0008, 0], [0.0016, 0, 0.0004], [0.0034, 0.02, 0.02], [0.0034, 0.055], [0.0014, 0.055],
  ]);
  const print = new Print({ inside: INSIDE, wall }).scale(0.1, 0, MARKED, (reading) => ZERO - reading * PER_ML)
    .text(`${MARKED} mL`, ZERO + 0.0205, 0.0028).text("Ex 20 °C  A", ZERO + 0.0155, 0.0016).text("±0.05 mL", ZERO + 0.0115, 0.0016);
  return { inside: INSIDE, wall, parts: [glass(wall), glass(jet)], print: print.shape() };
});

/** A 50 mL burette with a line every 0.1 mL. Its origin is the tip of the jet. */
export class Burette extends TapItem {
  constructor() { super(MARKED, design(), 3, TAP); }

  /** What the scale shows at the surface, in mL. It counts down from the top, so 0 is full. */
  get reading() { return MARKED + BELOW_SCALE - this.volume; }
  set reading(ml: number) { this.volume = MARKED + BELOW_SCALE - ml; }
}
