import { measuresOf, OpenItem, remembered } from "./item.ts";
import { GLASS } from "./materials.ts";
import { blown, outline } from "./outline.ts";
import { Print } from "./print.ts";
import { seeThroughMesh, sixSided } from "./shapes.ts";

/** Tube width and height in metres within ISO 4788, mL between lines, and the error that class A permits. */
const SIZES = {
  25: [0.021, 0.17, 0.5, 0.25], 50: [0.025, 0.195, 1, 0.5], 100: [0.029, 0.256, 1, 0.5],
  250: [0.039, 0.33, 2, 1], 500: [0.053, 0.38, 5, 2.5], 1000: [0.065, 0.46, 10, 5],
} as const;
const FLOOR = 0.0105;
const JOINT = 0.016;

/** The solid glass foot, which rises to meet the round tube. `flat` is the distance to a side. */
const foot = (flat: number, tube: number) => seeThroughMesh(sixSided(outline([
  [0, 0.0025], [flat * 0.72, 0.0025, flat * 0.1], [flat * 0.8, 0, flat * 0.1], [flat, 0, 0.0012], [flat, 0.0045, 0.002], [tube + (flat - tube) * 0.45, 0.0072, 0.006], [tube, 0.0105, 0.004], [tube, JOINT],
]), tube, flat), GLASS);

const design = remembered((size: keyof typeof SIZES) => {
  const [width, height, step, error] = measuresOf(SIZES, size), radius = width / 2, thick = 0.001 + width * 0.013, bore = radius - thick;
  const neck = height - 0.006, flare = 0.0016, bead = thick * 0.48;
  const shape = blown(
    [[0, FLOOR], [bore, FLOOR, bore * 0.35], [bore, neck, 0.012], [bore + flare, height, bead]],
    [[radius, JOINT], [radius, neck, 0.012], [radius + flare, height, bead]],
    { length: width * 0.24, depth: width * 0.5, halfWidth: 0.5 },
  );
  const print = new Print(shape), top = print.level(size), letters = width * 0.14;
  print.scale(step, Math.floor(size / step / 50) * 5 * step, size, print.level)
    .text(`${size} mL`, top + letters * 4.2, letters).text("In 20 °C  A", top + letters * 2.95, letters * 0.62).text(`±${error} mL`, top + letters * 1.95, letters * 0.62);
  return { ...shape, parts: [foot(0.006 + height * 0.1, radius)], print: print.shape() };
});

/** A measuring (graduated) cylinder of 25 to 1000 mL. Its pouring lip points along -x. */
export class MeasuringCylinder extends OpenItem {
  constructor(size: keyof typeof SIZES = 100) { super(size, design(size)); }
}
