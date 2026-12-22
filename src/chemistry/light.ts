import type { Band } from "./data.ts";

/** Something that absorbs light, and how much of it there is, in mol/L. */
export type Absorber = readonly [bands: readonly Band[], strength: number];

const FIRST = 400;
const STEP = 10;
/** Daylight (D65) as the eye sees it, as CIE 1931 X, Y and Z for every 10 nm from 400 to 700. */
const DAYLIGHT = [
  [0.1, 0, 0.46], [0.31, 0.01, 1.48], [1.16, 0.03, 5.58], [2.4, 0.09, 11.68], [3.51, 0.22, 17.53], [3.76, 0.41, 19.73],
  [3.3, 0.66, 18.92], [2.14, 0.97, 14.16], [1, 1.51, 8.73], [0.29, 2.11, 4.62], [0.03, 3.29, 2.77], [0.05, 5.12, 1.58],
  [0.58, 7.08, 0.74], [1.67, 8.83, 0.42], [2.86, 9.47, 0.19], [4.26, 9.83, 0.08], [5.63, 9.45, 0.03], [6.96, 8.71, 0.02],
  [8.34, 7.9, 0.01], [8.68, 6.36, 0.01], [9.12, 5.38, 0.01], [8.57, 4.26, 0], [7.12, 3.15, 0], [5.05, 2.07, 0],
  [3.52, 1.37, 0], [2.11, 0.79, 0], [1.23, 0.45, 0], [0.66, 0.24, 0], [0.33, 0.12, 0], [0.14, 0.05, 0], [0.07, 0.03, 0],
];
/** From X, Y and Z to linear red, green and blue. */
const SCREEN = [[0.032406, -0.015372, -0.004986], [-0.009689, 0.018758, 0.000415], [0.000557, -0.00204, 0.01057]];

export type Rgb = [red: number, green: number, blue: number];

/** Daylight after `cm` of a solution, by the Beer and Lambert law at each wavelength. Linear, from 0 to 1. */
export function throughLiquid(absorbers: readonly Absorber[], cm: number): Rgb {
  const seen = [0, 0, 0];
  DAYLIGHT.forEach((light, i) => {
    let absorbance = 0;
    for (const [bands, strength] of absorbers)
      for (const [peak, most, spread] of bands) absorbance += strength * most * Math.exp(-(((FIRST + i * STEP - peak) / spread) ** 2) / 2);
    const share = 10 ** (-absorbance * cm);
    for (let j = 0; j < 3; j++) seen[j] += light[j] * share;
  });
  const color = SCREEN.map((row) => row[0] * seen[0] + row[1] * seen[1] + row[2] * seen[2]), grey = seen[1] / 100;
  // A colour too pure for a screen is greyed just enough to fit, which keeps its hue better than cutting it off.
  const pure = Math.min(1, ...color.map((part) => (part < 0 ? grey / (grey - part) : 1)));
  const fit = color.map((part) => Math.max(0, grey + (part - grey) * pure)), most = Math.max(1, ...fit);
  return fit.map((part) => part / most) as Rgb;
}

/** Linear red, green and blue of a hex colour such as `#6fb4e0`. */
export function linear(hex: string): Rgb {
  return [1, 3, 5].map((at) => {
    const part = parseInt(hex.slice(at, at + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
}
