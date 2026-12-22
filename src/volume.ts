/** The inside of a round vessel as [radius, height] points from the bottom up, in metres. */
export type Profile = readonly (readonly [radius: number, height: number])[];

/** Points and weights of Fejér's first rule, which sums a smooth curve over 0 to 1 closely. */
const COUNT = 16;
const POINTS = Array.from({ length: COUNT }, (_, i) => (1 - Math.cos(((i + 0.5) * Math.PI) / COUNT)) / 2);
const WEIGHTS = POINTS.map((_, i) => {
  let weight = 1;
  for (let j = 1; j <= COUNT / 2; j++) weight -= (2 * Math.cos((j * (2 * i + 1) * Math.PI) / COUNT)) / (4 * j * j - 1);
  return weight / COUNT;
});

/** Sine of the tilt whose cosine is `up`. Never quite 0, so that an upright vessel needs no case of its own. */
export const sine = (up: number) => Math.sqrt(Math.max(1e-24, 1 - up * up));

/** What `cut` found last: the volume in m³ under a surface, and the area of that surface in m². */
const found = { volume: 0, area: 0 };

/** Slices a tilted vessel with a level surface. Between the slices that are all wet and all dry, it adds up parts of discs. */
function cut(profile: Profile, level: number, up: number) {
  const side = sine(up);
  let volume = 0, area = 0;
  for (let i = 1; i < profile.length; i++) {
    const r0 = profile[i - 1][0], h0 = profile[i - 1][1], wider = profile[i][0] - r0, tall = profile[i][1] - h0;
    if (tall <= 0) continue;
    // Depth of the slice's highest and lowest edge at both ends. Both are straight lines in between.
    const d0 = level - h0 * up, d1 = d0 - tall * up, s0 = r0 * side, s1 = (r0 + wider) * side;
    const high0 = d0 - s0, high1 = d1 - s1, low0 = d0 + s0, low1 = d1 + s1;
    if (low0 <= 0 && low1 <= 0) continue;
    let from = 0, to = 1, wetFrom = 0, wetTo = 0;
    if (high0 >= 0) from = wetTo = high1 >= 0 ? 1 : high0 / (high0 - high1);
    else if (high1 >= 0) to = wetFrom = high0 / (high0 - high1), wetTo = 1;
    if (low0 <= 0) from = Math.max(from, low0 / (low0 - low1));
    else if (low1 <= 0) to = Math.min(to, low0 / (low0 - low1));
    const a = r0 + wider * wetFrom, b = r0 + wider * wetTo;
    volume += (Math.PI / 3) * (a * a + a * b + b * b) * tall * (wetTo - wetFrom);
    for (let j = 0; from < to && j < COUNT; j++) {
      const t = from + (to - from) * POINTS[j], r = r0 + wider * t, thick = tall * (to - from) * WEIGHTS[j];
      const x = Math.min(1, Math.max(-1, (d0 - tall * up * t) / (r * side))), chord = Math.sqrt(1 - x * x);
      volume += r * r * Math.max(0, Math.PI - Math.acos(x) + x * chord) * thick;
      area += (2 * r * chord * thick) / side;
    }
  }
  found.volume = volume;
  found.area = area;
  return found;
}

/** Volume in cm³ under a level surface `level` metres above the origin. `up` is the cosine of the tilt, 1 when upright. */
export function volumeBelow(profile: Profile, level: number, up = 1) {
  return cut(profile, level, up).volume * 1e6;
}

/** Area in m² of that surface. */
export function surfaceArea(profile: Profile, level: number, up = 1) {
  return cut(profile, level, up).area;
}

/** Height in metres above the origin at which `cm3` settles. The inverse of `volumeBelow`, quickest with a close `guess`. */
export function levelOf(profile: Profile, cm3: number, up = 1, guess = NaN) {
  const side = sine(up);
  let low = Infinity, high = -Infinity;
  for (const point of profile) {
    low = Math.min(low, point[1] * up - point[0] * side);
    high = Math.max(high, point[1] * up + point[0] * side);
  }
  let level = guess > low && guess < high ? guess : (low + high) / 2;
  // Newton's method, kept between two levels that are known to be too low and too high.
  for (let i = 0; i < 50; i++) {
    const { volume, area } = cut(profile, level, up), step = (cm3 * 1e-6 - volume) / area;
    if (Math.abs(step) < 1e-11 || high - low < 1e-11) break;
    if (step > 0) low = level;
    else high = level;
    level = level + step > low && level + step < high ? level + step : (low + high) / 2;
  }
  return level;
}

/** The most a vessel holds at this tilt, in cm³, before it spills over its rim. */
export function brimful(profile: Profile, up = 1) {
  const rim = profile[profile.length - 1];
  return volumeBelow(profile, rim[1] * up - rim[0] * sine(up), up);
}

/** How much further a vessel holding `cm3` can tip before it spills, up to `most`. All angles are in radians. */
export function tiltLeft(profile: Profile, cm3: number, tilt: number, most: number) {
  const holds = (more: number) => brimful(profile, Math.cos(Math.min(Math.PI, tilt + more))) >= cm3;
  if (holds(most)) return most;
  let low = 0, high = most;
  for (let i = 0; i < 10; i++) {
    const middle = (low + high) / 2;
    if (holds(middle)) low = middle;
    else high = middle;
  }
  return low;
}

/** Radius of the inside at a height above the origin, both in metres. */
export function radiusAt(profile: Profile, height: number) {
  for (let i = 1; i < profile.length; i++) {
    const from = profile[i - 1], to = profile[i];
    if (to[1] > from[1] && height <= to[1]) return from[0] + (to[0] - from[0]) * Math.max(0, (height - from[1]) / (to[1] - from[1]));
  }
  return profile[profile.length - 1][0];
}
