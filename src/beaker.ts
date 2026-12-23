import { measuresOf, OpenItem, remembered } from "./item.ts";
import { blown } from "./outline.ts";
import { Print } from "./print.ts";

/** Low form beakers of ISO 3819: width and height in metres, and mL between marks. */
const SIZES = {
  50: [0.042, 0.06, 10], 100: [0.05, 0.07, 20], 150: [0.06, 0.08, 25], 250: [0.07, 0.095, 50],
  400: [0.08, 0.11, 50], 600: [0.09, 0.125, 100], 1000: [0.105, 0.145, 100],
} as const;

const design = remembered((size: keyof typeof SIZES) => {
  const [width, height, step] = measuresOf(SIZES, size), radius = width / 2, thick = 0.0011 + width * 0.005, foot = width * 0.11;
  const flare = 0.0022, neck = height - 0.008, bead = thick * 0.48;
  const shape = blown(
    [[0, thick * 1.5], [radius - thick, thick * 1.5, foot - thick], [radius - thick, neck, 0.014], [radius - thick + flare, height, bead]],
    [[0, 0.0007], [radius * 0.7, 0, width * 0.7], [radius, 0, foot], [radius, neck, 0.014], [radius + flare, height, bead]],
    { length: width * 0.13, depth: width * 0.26, halfWidth: 0.42 },
  );
  const print = new Print(shape).marks(step, size * 0.8, width * 0.052).text(`${size} mL`, height * 0.79, width * 0.07);
  return { ...shape, print: print.shape() };
});

/** A beaker of 50 to 1000 mL. Its pouring lip points along -x, so a positive `rotation.z` tips it forward. */
export class Beaker extends OpenItem {
  constructor(size: keyof typeof SIZES = 250) { super(size, design(size)); }
}
