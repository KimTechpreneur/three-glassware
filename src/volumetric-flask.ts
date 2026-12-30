import { socket, stopper } from "./ground-joint.ts";
import { measuresOf, OpenItem, remembered } from "./item.ts";
import { blown, shoulder } from "./outline.ts";
import { Print } from "./print.ts";
import { volumeBelow } from "./volume.ts";

/** Flasks of ISO 1042: height, width, base and bore of the neck in metres, the stopper, and the error that class A permits. */
const SIZES = {
  50: [0.14, 0.05, 0.035, 0.011, "12/21", 0.06], 100: [0.17, 0.06, 0.04, 0.013, "14/23", 0.1], 250: [0.22, 0.08, 0.055, 0.015, "14/23", 0.15],
  500: [0.26, 0.1, 0.07, 0.019, "19/26", 0.25], 1000: [0.3, 0.125, 0.085, 0.023, "24/29", 0.4],
} as const;

const design = remembered((size: keyof typeof SIZES) => {
  const [height, width, base, bore, joint, error] = measuresOf(SIZES, size), thick = 0.0009 + width * 0.004, belly = width / 2, neck = bore / 2 + thick, top = socket(joint, neck, height, thick);
  const ring = height * 0.6;
  const body = (middle: number) => blown(
    [[0, thick * 1.5], [belly - thick, thick * 1.5, belly - base / 2], ...shoulder(belly - thick, middle, neck - thick, 0.012, 0.62), ...top.inner],
    [[0, 0.0012], [base * 0.36, 0, base * 0.8], [belly, 0, belly - base / 2], ...shoulder(belly, middle, neck, 0.011, 0.62), ...top.outer],
  );
  // Raising the shoulder adds belly and takes away neck, which puts exactly `size` below the ring.
  const start = belly, missing = size - volumeBelow(body(start).inside, ring), shape = body(start + (missing * 1e-6) / (Math.PI * ((belly - thick) ** 2 - (bore / 2) ** 2)));
  const print = new Print(shape).line(ring, Math.PI * 2);
  const letters = width * 0.08;
  print.text(`${size} mL`, belly * 1.05, letters).text("In 20 °C  A", belly * 1.05 - letters * 1.1, letters * 0.55).text(`±${error} mL`, belly * 1.05 - letters * 2, letters * 0.55);
  return { ...shape, parts: [top.ground], print: print.shape(), cover: stopper(joint, height) };
});

/** A volumetric flask of 50 to 1000 mL that holds its size exactly at the ring. It comes open, and `closed` puts the stopper in. */
export class VolumetricFlask extends OpenItem {
  constructor(size: keyof typeof SIZES = 100) {
    super(size, design(size));
    this.closed = false;
  }
}
