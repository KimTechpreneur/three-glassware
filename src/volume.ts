/** The inside of a round vessel as [radius, height] points from the bottom up, in metres. */
export type Profile = readonly (readonly [radius: number, height: number])[];

const SLICES = 32;

/** Share of a disc on the low side of a chord `x` radii from its centre. */
function discShare(x: number) {
  if (Math.abs(x) >= 1) return x > 0 ? 1 : 0;
  return 1 - (Math.acos(x) - x * Math.sqrt(1 - x * x)) / Math.PI;
}

const sine = (up: number) => Math.sqrt(Math.max(0, 1 - up * up));

/** Volume in cm³ under a level surface `level` metres above the origin. `up` is the cosine of the tilt, 1 when upright. */
export function volumeBelow(profile: Profile, level: number, up = 1) {
  const side = sine(up);
  let volume = 0;
  for (let i = 1; i < profile.length; i++) {
    const [r0, h0] = profile[i - 1], [r1, h1] = profile[i], thick = (h1 - h0) / SLICES;
    for (let j = 0; thick > 0 && j < SLICES; j++) {
      const t = (j + 0.5) / SLICES, r = r0 + (r1 - r0) * t, depth = level - (h0 + (h1 - h0) * t) * up;
      const lean = r * side, half = (thick * Math.abs(up)) / 2;
      // Near upright the surface cuts through a slice, otherwise it cuts across it.
      const share = lean > half ? discShare(depth / lean) : Math.min(1, Math.max(0, 0.5 + depth / (2 * half)));
      volume += Math.PI * r * r * thick * share;
    }
  }
  return volume * 1e6;
}

/** Height in metres above the origin at which `volume` cm³ settles. The inverse of `volumeBelow`. */
export function levelOf(profile: Profile, volume: number, up = 1) {
  const side = sine(up);
  let low = Math.min(...profile.map(([r, h]) => h * up - r * side));
  let high = Math.max(...profile.map(([r, h]) => h * up + r * side));
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2;
    if (volumeBelow(profile, middle, up) <= volume) low = middle;
    else high = middle;
  }
  return low;
}

/** The most a vessel holds at this tilt, in cm³, before it spills over its rim. */
export function brimful(profile: Profile, up = 1) {
  const [r, h] = profile[profile.length - 1];
  return volumeBelow(profile, h * up - r * sine(up), up);
}
