import type { Profile } from "../../src/index.ts";
import { between, type Random } from "./forall.ts";

/** A round inside of 2 to 9 points, from test tube to jug size, with flat floors and shelves now and then. */
export function outline(random: Random): Profile {
  let height = between(random, 0, 0.01);
  const points: [number, number][] = [[random() < 0.5 ? 0 : between(random, 0.0005, 0.06), height]];
  for (let i = Math.floor(between(random, 1, 9)); i > 0; i--) {
    if (random() > 0.2) height += between(random, 0.001, 0.08);
    points.push([between(random, 0.0005, 0.06), height]);
  }
  return points;
}

/** Shrinking must not leave an outline that could never hold liquid. */
export const isOutline = (p: Profile) =>
  p.length > 1 && p.at(-1)![1] - p[0][1] >= 0.001 && p.every(([r, h], i) => r >= 0 && (i === 0 || h >= p[i - 1][1])) && p.some(([r]) => r >= 0.0005);
