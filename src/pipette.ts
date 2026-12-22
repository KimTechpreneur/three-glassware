import { Color } from "three";
import { remembered, TipItem } from "./item.ts";
import { RED } from "./materials.ts";
import { COARSE, outline, type Corner } from "./outline.ts";
import { inked, Print } from "./print.ts";
import { fused, glass, solid } from "./shapes.ts";

const MARKED = 25;
const TOP = 0.495;

/** One side of the glass, `thick` metres outside the bore. ISO 648 gives the lengths. */
const side = (thick: number): Corner[] => [
  [0.0017 + thick, 0.022, 0.03], [0.0017 + thick, 0.222, 0.03], [0.0097 + thick, 0.243, 0.014], [0.0097 + thick, 0.3025, 0.014], [0.0017 + thick, 0.3235, 0.03],
];

/** A ball between two necks. The corners are where the curve's tangents meet. */
const ball = (radius: number, middle: number, neck: number): Corner[] => {
  const half = Math.sqrt(radius ** 2 - neck ** 2), meet = (radius * (radius - neck)) / half;
  return [[neck, middle - half, radius * 0.05], [radius, middle - meet, radius * 0.94], [radius, middle + meet, radius * 0.94], [neck, middle + half, radius * 0.05]];
};
/** A rubber filler with its valves: S lets liquid in, E lets it out and A lets the air out of the ball. */
function filler() {
  const body: Corner[] = [
    [0, 0.47], [0.0036, 0.47], [0.0058, 0.47, 0.0008], [0.0052, 0.501, 0.002], ...ball(0.0088, 0.5105, 0.0045), ...ball(0.028, 0.5475, 0.006), ...ball(0.0088, 0.585, 0.0045),
    [0.0045, 0.5945], [0.0062, 0.5985, 0.001], [0.0058, 0.603, 0.0015], [0, 0.603],
  ];
  const branch = solid([[0, 0], [0.0034, 0], [0.0034, 0.009], ...ball(0.0078, 0.0175, 0.0034), [0.0034, 0.026], [0.0046, 0.029, 0.001], [0.0042, 0.033, 0.0012], [0, 0.033]], RED);
  branch.rotation.z = -Math.PI / 2;
  branch.position.y = 0.49;
  const letter = (on: Corner[], words: string, y: number) => inked(new Print({ inside: [], wall: outline(on) }).text(words, y, 0.005).shape(), new Color("white"));
  const out = letter(ball(0.0078, 0.49, 0.0034), "E", 0.4875);
  out.position.x = 0.0175;
  return [fused(solid(body, RED), branch), letter(body, "S", 0.508), letter(body, "A", 0.5825), out];
}

const design = remembered(() => {
  const inside = outline([[0.0006, 0], ...side(0), [0.0017, 0.44]], COARSE);
  const wall = outline([
    [0.0006, 0], [0.0013, 0, 0.0003], ...side(0.0011), [0.0028, TOP, 0.0005], [0.0017, TOP, 0.0005], ...side(0).reverse(), [0.0006, 0],
  ]);
  const print = new Print({ inside, wall });
  print.line(print.level(MARKED), Math.PI * 2, 0, 0.0003).line(0.462, Math.PI * 2, 0, 0.004)
    .text(`${MARKED} mL`, 0.2775, 0.0042).text("Ex 20 °C  A", 0.27, 0.0023).text("±0.03 mL", 0.2645, 0.0023);
  return { inside, wall, parts: [glass(wall), ...filler()], print: print.shape() };
});

/** A 25 mL pipette with a rubber filler. Its origin is the tip. */
export class Pipette extends TipItem {
  constructor() { super(MARKED, design(), 5); }
}
