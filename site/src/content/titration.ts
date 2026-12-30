import type { Solution } from "three-glassware";

/** Stands next to every titration. */
export const SAFETY = "A model for teaching. Never a guide for real laboratory work.";

/** An acid in the flask and a base in the burette, both this strong, in mol/L. Volumes are in mL. */
export const STRENGTH = 0.1;
export const ACID = 25;
export const MOST = 35;
/** One drop. */
export const DROP = 0.05;

/** From this pH on phenolphthalein is pink. */
export const PINK = 8.2;

/** What is in the flask after some of the base went in. The caller hands over the class, so that this file loads nothing. */
export function flaskAfter(added: number, Kind: typeof Solution) {
  return new Kind({ HCl: STRENGTH }, ACID).drip("phenolphthalein").add(new Kind({ NaOH: STRENGTH }, added));
}

/** Shares of the way down the page and the volume added there. Most of it goes to the few drops where the colour turns. */
const STEPS = [[0, 0], [0.3, 23.5], [0.45, 24.7], [0.7, 25.3], [0.8, 26.5], [1, MOST]];

function along(from: 0 | 1, value: number) {
  const next = Math.max(1, STEPS.findIndex((step) => step[from] >= value)), a = STEPS[next - 1], b = STEPS[next], to = 1 - from;
  return a[to] + ((b[to] - a[to]) * (value - a[from])) / (b[from] - a[from]);
}

export const addedAt = (share: number) => Math.round(along(0, share) / DROP) * DROP;
export const shareAt = (added: number) => along(1, added);
