import { measuresOf, OpenItem, remembered } from "./item.ts";
import { blown, rolledRim } from "./outline.ts";
import { Print } from "./print.ts";

/** Narrow neck flasks of ISO 1773: width, neck width and height in metres, and mL between marks. */
const SIZES = {
  50: [0.051, 0.022, 0.09, 10], 100: [0.064, 0.022, 0.105, 20], 250: [0.085, 0.034, 0.145, 50],
  500: [0.105, 0.034, 0.18, 100], 1000: [0.131, 0.042, 0.22, 200],
} as const;

const design = remembered((size: keyof typeof SIZES) => {
  const [width, across, height, step] = measuresOf(SIZES, size), neck = across / 2, thick = 0.0009 + width * 0.005;
  const foot = width * 0.13, floor = thick * 1.6, waist = height * 0.74, rim = rolledRim(neck, height, thick);
  // Rounding the foot of a cone takes some of its width away, and the flask should still measure `width`.
  const lean = Math.atan((width / 2 - neck) / waist), base = width / 2 + foot * (Math.tan(Math.PI / 4 + lean / 2) - 1);
  const shape = blown(
    [[0, floor], [base - thick, floor, foot - thick], [neck - thick, waist, 0.022], ...rim.inner],
    [[0, 0.0012], [width * 0.33, 0, width * 0.7], [base, 0, foot], [neck, waist, 0.02], ...rim.outer],
  );
  const print = new Print(shape).marks(step, size * 0.8, width * 0.045).text(`${size} mL`, waist * 0.84, width * 0.05);
  return { ...shape, print: print.shape() };
});

/** An Erlenmeyer (conical) flask of 50 to 1000 mL. It pours in any direction. */
export class ConicalFlask extends OpenItem {
  constructor(size: keyof typeof SIZES = 250) { super(size, design(size)); }
}
