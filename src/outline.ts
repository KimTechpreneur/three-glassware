import type { Lip } from "./lip.ts";
import type { Profile } from "./volume.ts";

/** A corner of an outline as [radius, height], and the radius of the curve that rounds it. */
export type Corner = readonly [radius: number, height: number, round?: number];

/** How far, in metres, a facet may stray from the true curve. A finger's width away that is still under a pixel. */
const FINE = 0.00005;
/** The same for the inside. The liquid is worked out along it again and again, so it has few points. */
export const COARSE = 0.00025;
const WIDEST_STEP = Math.PI / 7;

/** Steps that keep a curve of this radius smooth over `turn` radians. */
export function stepsFor(radius: number, turn = Math.PI * 2, precision = FINE, widest = WIDEST_STEP) {
  const step = Math.min(widest, 2 * Math.acos(Math.max(0, 1 - precision / radius)));
  return Math.ceil(turn / step - 1e-6);
}

/** Turns corners into a smooth line. Its first and last points are never rounded. */
export function outline(corners: readonly Corner[], precision = FINE, widest = WIDEST_STEP): Profile {
  const line = corners.flatMap(([x, y, round = 0], i): Profile => {
    const before = corners[i - 1], after = corners[i + 1];
    if (!round || !before || !after) return [[x, y]];
    const from = Math.atan2(y - before[1], x - before[0]), to = Math.atan2(after[1] - y, after[0] - x);
    const turn = Math.atan2(Math.sin(to - from), Math.cos(to - from)), side = Math.sign(turn);
    if (Math.abs(turn) < 1e-6) return [];
    const reach = round * Math.tan(Math.abs(turn) / 2), steps = stepsFor(round, Math.abs(turn), precision, widest);
    const centre = [x - reach * Math.cos(from) - side * round * Math.sin(from), y - reach * Math.sin(from) + side * round * Math.cos(from)];
    return Array.from({ length: steps + 1 }, (_, step) => {
      const angle = from + (turn * step) / steps;
      return [centre[0] + side * round * Math.sin(angle), centre[1] - side * round * Math.cos(angle)];
    });
  });
  // Curves that meet share a point, and two equal points would have no direction.
  return line.filter(([x, y], i) => !i || Math.hypot(x - line[i - 1][0], y - line[i - 1][1]) > 1e-9);
}

/** The liquid's outline, the glass that goes round it, and a pouring lip if it has one. */
export interface Blown { inside: Profile; wall: Profile; lip?: Lip }

/** How far below the top of the glass a vessel is brimful, in metres. The rim is rounded above that. */
const BRIM = 0.0016;

/** Outlines of an open vessel, from the inner and the outer side of its glass, each from the bottom up. */
export function blown(inner: readonly Corner[], outer: readonly Corner[], lip?: Lip): Blown {
  const wall = outline([...outer, ...[...inner].reverse()]), [[x0, y0], [x1, y1]] = inner.slice(-2), share = 1 - BRIM / Math.hypot(x1 - x0, y1 - y0);
  return { inside: outline([...inner.slice(0, -1), [x0 + (x1 - x0) * share, y0 + (y1 - y0) * share]], COARSE), wall: lip ? bendable(wall, lip, outer[outer.length - 1][1]) : wall, lip };
}

/** Cuts long pieces of a line where the lip is, so that it can bend them smoothly. `rim` is the height of the glass. */
export function bendable(line: Profile, { depth }: Lip, rim: number): Profile {
  const step = depth / 7, heights = Array.from({ length: 7 }, (_, i) => rim - depth + i * step);
  return line.flatMap((a, i): Profile => {
    const b = line[i + 1];
    if (!b || Math.hypot(b[0] - a[0], b[1] - a[1]) < step) return [a];
    const between = heights.filter((h) => (h - a[1]) * (h - b[1]) < 0);
    if (b[1] < a[1]) between.reverse();
    return [a, ...between.map((h) => [a[0] + ((b[0] - a[0]) * (h - a[1])) / (b[1] - a[1]), h] as const)];
  });
}

/** Corners from the widest part of a ball up to its neck. The line between them leans at most `lean` radians from upright, or runs straight into the neck's curve. */
export function shoulder(ball: number, middle: number, neck: number, round: number, lean = Math.PI): Corner[] {
  const angle = Math.min(lean, 0.99 * Math.acos((neck + round) / (ball + round)));
  const rise = ball * Math.sin(angle) + (ball * Math.cos(angle) - neck) / Math.tan(angle);
  return [[ball, middle + ball * Math.tan(angle / 2), ball], [neck, middle + rise, round]];
}

/** The rolled rim of a flask's neck or a tube, for `blown`. `neck` is the outer radius below it. */
export function rolledRim(neck: number, top: number, thick: number): { inner: Corner[]; outer: Corner[] } {
  const out = 0.0012 + neck * 0.14, tall = out * 1.1;
  return {
    inner: [[neck - thick, top - tall, tall], [neck - thick + out * 0.4, top, out * 0.4]],
    outer: [[neck, top - tall * 1.5, tall * 0.6], [neck + out, top - tall * 0.95, out * 0.42], [neck + out, top, out * 0.42]],
  };
}

/** Radius of the outside at a height. */
export function outerRadius(wall: Profile, height: number) {
  let radius = 0;
  for (let i = 1; i < wall.length; i++) {
    const [r0, h0] = wall[i - 1], [r1, h1] = wall[i];
    if (h0 !== h1 && (height - h0) * (height - h1) <= 0) radius = Math.max(radius, r0 + ((r1 - r0) * (height - h0)) / (h1 - h0));
  }
  return radius;
}
