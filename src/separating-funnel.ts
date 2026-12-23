import type { Object3D, Vector3 } from "three";
import { socket, stopper } from "./ground-joint.ts";
import { flowThrough, measuresOf, remembered } from "./item.ts";
import { GLASS } from "./materials.ts";
import { blown, outline, shoulder, type Corner } from "./outline.ts";
import { Print } from "./print.ts";
import { glass, seeThroughMesh, slanted } from "./shapes.ts";
import { TapItem } from "./tap-item.ts";

/** Pear shaped funnels of ISO 4800: height of the body, its width and glass, width of the stem and bore of the tap in metres, and the stopper. */
const SIZES = {
  100: [0.12, 0.066, 0.0014, 0.009, 0.0025, "19/26"], 250: [0.16, 0.087, 0.0015, 0.01, 0.0025, "24/29"], 500: [0.2, 0.107, 0.0016, 0.01, 0.004, "29/32"],
} as const;
/** How far from the axis of the tap the glass begins, above and below it, and where the stem ends. */
const START = 0.0055;
const STEM = 0.085;

/** Corners of a pear: a pipe that widens from the height `low` into a ball, and the ball's neck. */
function pear(pipe: number, low: number, ball: number, middle: number, neck: number): Corner[] {
  // The line from the pipe that just touches the ball.
  const lean = Math.asin(ball / Math.hypot(pipe, middle - low)) - Math.atan(pipe / (middle - low));
  return [[pipe, low, 0.01], [ball, middle - ball * Math.tan(lean / 2), ball], ...shoulder(ball, middle, neck, 0.008)];
}

const design = remembered((size: keyof typeof SIZES) => {
  const [height, width, thick, across, bore, joint] = measuresOf(SIZES, size), ball = width / 2, pipe = across / 2, neck = ball * 0.33, top = START + height;
  const mouth = socket(joint, neck, top, thick), middle = top - ball * 1.08 - 0.04, low = START + 0.009;
  const shape = blown(
    [[bore / 2, START], [bore / 2, START + 0.003, 0.002], ...pear(pipe - thick, low, ball - thick, middle, neck - thick), ...mouth.inner],
    [[pipe, START], ...pear(pipe, low, ball, middle, neck), ...mouth.outer],
  );
  const stem = outline([[pipe - 0.0013, -START], [pipe - 0.0013, -STEM], [pipe, -STEM], [pipe, -START], [pipe - 0.0013, -START]]);
  const print = new Print(shape).text(`${size} mL`, middle, width * 0.06);
  return {
    ...shape, parts: [glass(shape.wall), mouth.ground, seeThroughMesh(slanted(stem), GLASS)], print: print.shape(), cover: stopper(joint, top), fastest: flowThrough(bore, height),
  };
});

/** A separating funnel of 100, 250 or 500 mL. Its origin is the tap, and the stem hangs below. */
export class SeparatingFunnel extends TapItem {
  private readonly cover: Object3D;

  constructor(size: keyof typeof SIZES = 250) {
    super(size, design(size), design(size).fastest, 0);
    this.cover = design(size).cover.clone();
    this.build(this.cover);
    this.closed = false;
  }

  override copy(source: this, recursive = true) {
    this.closed = source.closed;
    return super.copy(source, recursive);
  }

  /** Whether the stopper is in. No air or liquid gets in then, so nothing leaves. */
  get closed() { return this.cover.visible; }
  set closed(on: boolean) { this.cover.visible = on; }

  override get outflow() { return this.closed ? 0 : super.outflow; }

  override catches(point: Vector3) { return !this.closed && super.catches(point); }
}
