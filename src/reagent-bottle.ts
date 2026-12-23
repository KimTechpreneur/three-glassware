import { socket, stopper } from "./ground-joint.ts";
import { CoveredItem, measuresOf, remembered } from "./item.ts";
import { blown } from "./outline.ts";
import { Print } from "./print.ts";

/** Narrow neck bottles from the DURAN catalogue: width and height in metres, and the stopper. */
const SIZES = { 100: [0.052, 0.096, "14/15"], 250: [0.07, 0.13, "19/26"], 500: [0.086, 0.164, "24/29"] } as const;

const design = remembered((size: keyof typeof SIZES) => {
  const [width, height, joint] = measuresOf(SIZES, size), body = width / 2, thick = 0.0016 + width * 0.008, neck = width * 0.2, top = socket(joint, neck, height, thick);
  const foot = width * 0.09, arch = width * 0.22, high = height - width * 0.58;
  const shape = blown(
    [[0, thick * 1.7], [body - thick, thick * 1.7, foot], [body - thick, high - width * 0.12, arch], [neck - thick, high, 0.005], ...top.inner],
    [[0, 0.0018], [body * 0.6, 0.0012, 0.01], [body * 0.76, 0, 0.004], [body, 0, foot], [body, high - width * 0.11, arch], [neck, high + thick, 0.005], ...top.outer],
  );
  return { ...shape, parts: [top.ground], print: new Print(shape).text(`${size} mL`, height * 0.36, width * 0.075).shape(), cover: stopper(joint, height) };
});

/** A narrow neck reagent bottle of 100 to 500 mL. It comes with its stopper in, so set `closed` to false before you pour. */
export class ReagentBottle extends CoveredItem {
  constructor(size: keyof typeof SIZES = 250) { super(size, design(size), true); }
}
