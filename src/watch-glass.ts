import { OpenItem, remembered } from "./item.ts";
import { blown, type Corner } from "./outline.ts";

/** Widths of DIN 12341 in mm. */
type Size = 60 | 80 | 100;

const design = remembered((size: Size) => {
  // The glass is part of a ball whose radius is the width, so its edge leans by 30°. One round corner makes the whole curve.
  const width = size / 1000, thick = 0.0008 + width * 0.01, bead = thick * 0.42, rise = width * (1 - Math.cos(Math.PI / 6));
  const side = (ball: number, low: number): Corner[] => [[0, low], [ball * Math.tan(Math.PI / 12), low, ball * 0.95]];
  return blown(
    [...side(width - thick, thick), [(width - thick) / 2, rise + thick * Math.cos(Math.PI / 6), bead]], [...side(width, 0), [width / 2, rise, bead]],
  );
});

/** A shallow watch glass 60, 80 or 100 mm wide. */
export class WatchGlass extends OpenItem {
  constructor(size: Size = 80) { super(size, design(size)); }
}
