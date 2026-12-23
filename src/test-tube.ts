import { measuresOf, OpenItem, remembered } from "./item.ts";
import { blown, rolledRim } from "./outline.ts";

/** Width, height and glass thickness in metres, from the DURAN catalogue. */
const SIZES = { 20: [0.016, 0.16, 0.0011], 70: [0.025, 0.2, 0.0011], 100: [0.03, 0.2, 0.0012] } as const;

const design = remembered((size: keyof typeof SIZES) => {
  const [width, height, thick] = measuresOf(SIZES, size), radius = width / 2, bore = radius - thick, rim = rolledRim(radius, height, thick);
  return blown([[0, thick], [bore, thick, bore], ...rim.inner], [[0, 0], [radius, 0, radius], ...rim.outer]);
});

/** A test tube of 20, 70 or 100 mL. Its origin is the round bottom, so it needs a rack or a clamp to stand. */
export class TestTube extends OpenItem {
  constructor(size: keyof typeof SIZES = 20) { super(size, design(size)); }
}
