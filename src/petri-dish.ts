import { OpenItem, remembered } from "./item.ts";
import { blown, outline } from "./outline.ts";
import { glass } from "./shapes.ts";

/** A dish from the DUROPLAN catalogue in metres: width of the lid and of the dish, and height with and without the lid. */
const LID = 0.1;
const DISH = 0.094;
const CLOSED = 0.022;
const OPEN = 0.02;
const THICK = 0.0016;

const design = remembered(() => {
  const dish = DISH / 2, lid = LID / 2, rest = OPEN + 0.0001, edge = CLOSED - 0.0165;
  const cover = glass(outline([
    [0, rest], [lid - THICK, rest, 0.0012], [lid - THICK, edge, THICK * 0.48], [lid, edge, THICK * 0.48], [lid, CLOSED, 0.0026], [0, CLOSED],
  ]));
  const shape = blown(
    [[0, THICK * 1.2], [dish - THICK, THICK * 1.2, 0.0022], [dish - THICK, OPEN, THICK * 0.48]], [[0, 0], [dish, 0, 0.003], [dish, OPEN, THICK * 0.48]],
  );
  return { ...shape, cover };
});

/** A Petri dish 100 mm wide. It comes open, and `closed` puts the lid on. */
export class PetriDish extends OpenItem {
  constructor() {
    super(LID * 1000, design());
    this.closed = false;
  }
}
