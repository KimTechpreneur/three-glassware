import { Vector3 } from "three";
import { GRAVITY, TENSION, VISCOSITY } from "./water.ts";

/** Where the slope of the Bessel function J1 is first zero. It sets the longest wave that fits a round vessel. */
const FIRST_MODE = 1.8412;
/** The film that drags on the wall, over the radius, gives the damping. Small glasses calm down some times faster than that. */
const DRAG = 6;
/** Steepest surface, in radians. Real waves break beyond it. */
export const STEEPEST = 0.45;

const AXES = ["x", "z"] as const;

/** Eases a pull towards `most` instead of cutting it off. Returns what to multiply it by. */
const soften = (size: number, most: number) => (most > 0 ? 1 / Math.sqrt(1 + (size / most) ** 2) : 0);

/** The lowest wave in a round vessel: the whole surface swings from side to side like a damped pendulum. */
export class Slosh {
  /** Which way the surface faces, in world space. Straight up when calm. */
  readonly normal = new Vector3(0, 1, 0);
  private readonly slope = new Vector3();
  private readonly swing = new Vector3();
  private readonly pull = new Vector3();
  private readonly last = new Vector3();
  private readonly pace = new Vector3();
  private seen = false;

  /** Notes where the vessel is now. Returns false when nothing moves. */
  follow(at: Vector3, unit: number, seconds: number) {
    const { last, pace, pull } = this;
    if (!this.seen) last.copy(at);
    this.seen = true;
    // How far it moved, its new pace and the change of pace, one after the other in the same vector.
    pull.subVectors(at, last).setY(0).divideScalar(unit * seconds);
    last.copy(at);
    pull.sub(pace);
    pace.add(pull);
    pull.divideScalar(seconds * GRAVITY);
    pull.multiplyScalar(soften(pull.length(), 1));
    if (Math.max(pull.lengthSq(), this.slope.lengthSq(), this.swing.lengthSq() * 1e-3) > 1e-9) return true;
    this.slope.set(0, 0, 0);
    this.swing.set(0, 0, 0);
    this.normal.set(0, 1, 0);
    return false;
  }

  /** Swings on in a vessel with this radius and depth at the surface, in metres, leaning at most `room` radians. */
  step(radius: number, depth: number, room: number, seconds: number) {
    const { slope, swing, pull } = this;
    const wave = FIRST_MODE / radius, stiff = 1 + (TENSION * wave * wave) / GRAVITY;
    const rate = Math.sqrt(GRAVITY * wave * Math.tanh(wave * depth) * stiff);
    const damp = Math.min(0.9, (DRAG * Math.sqrt(VISCOSITY / rate)) / radius) * rate, beat = Math.sqrt(rate * rate - damp * damp);
    // The exact motion under a steady pull, so any frame time is stable.
    const fade = Math.exp(-damp * seconds), c = fade * Math.cos(beat * seconds), s = (fade * Math.sin(beat * seconds)) / beat;
    for (const axis of AXES) {
      const rest = pull[axis] / stiff, off = slope[axis] - rest, speed = swing[axis];
      slope[axis] = rest + off * (c + damp * s) + speed * s;
      swing[axis] = speed * (c - damp * s) - off * rate * rate * s;
    }
    this.normal.copy(slope).multiplyScalar(soften(slope.length(), Math.tan(room))).setY(1).normalize();
  }
}
