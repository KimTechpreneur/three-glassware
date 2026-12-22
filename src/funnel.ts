import { flowThrough, remembered, TipItem } from "./item.ts";
import { GLASS } from "./materials.ts";
import { blown } from "./outline.ts";
import { seeThroughMesh, slanted } from "./shapes.ts";

/** Funnels of ISO 4798, all with an angle of 60°: height, width of the stem and its length in metres. */
const SIZES = { 35: [0.06, 0.006, 0.035], 70: [0.125, 0.008, 0.07] } as const;

const design = remembered((size: keyof typeof SIZES) => {
  const [height, across, stem] = SIZES[size], rim = size / 2000, thick = 0.001 + size * 0.000008, pipe = across / 2, bore = pipe - 0.001;
  // The liquid starts halfway up the slanted cut.
  const shape = blown(
    [[bore, 0.0023], [bore, stem + 0.002, 0.012], [rim - thick, height, thick * 0.45]],
    [[pipe, 0], [pipe, stem, 0.012], [rim, height - thick, thick * 0.45], [rim, height, thick * 0.45]],
  );
  const wall = shape.wall.map(([r, y]) => (y === 0.0023 ? [r, 0] as const : [r, y] as const));
  return { ...shape, wall, parts: [seeThroughMesh(slanted(wall, 0), GLASS)], fastest: flowThrough(2 * bore, height) };
});

/** A funnel 35 or 70 mm wide. What it receives runs straight out of its stem, unless `open` is 0. Its origin is the end of the stem. */
export class Funnel extends TipItem {
  constructor(size: keyof typeof SIZES = 70) {
    super(size, design(size), design(size).fastest);
    this.open = 1;
  }
}
