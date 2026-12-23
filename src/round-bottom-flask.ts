import { measuresOf, OpenItem, remembered } from "./item.ts";
import { blown, rolledRim, shoulder } from "./outline.ts";
import { Print } from "./print.ts";

/** Narrow neck flasks of ISO 1773: width, neck width and height in metres. */
const SIZES = {
  50: [0.051, 0.026, 0.095], 100: [0.064, 0.026, 0.11], 250: [0.085, 0.034, 0.144], 500: [0.105, 0.034, 0.168], 1000: [0.131, 0.042, 0.2], 2000: [0.166, 0.042, 0.26],
} as const;

const design = remembered((size: keyof typeof SIZES) => {
  const [width, across, height] = measuresOf(SIZES, size), ball = width / 2, neck = across / 2, thick = 0.0009 + width * 0.005, rim = rolledRim(neck, height, thick);
  const shape = blown(
    [[0, thick], [ball - thick, thick, ball - thick], ...shoulder(ball - thick, ball, neck - thick, 0.007), ...rim.inner],
    [[0, 0], [ball, 0, ball], ...shoulder(ball, ball, neck, 0.006), ...rim.outer],
  );
  return { ...shape, print: new Print(shape).text(`${size} mL`, ball * 1.05, width * 0.055).shape() };
});

/** A round bottom flask of 50 to 2000 mL. Its origin is the lowest point, so it needs a clamp or a ring to stand. */
export class RoundBottomFlask extends OpenItem {
  constructor(size: keyof typeof SIZES = 250) { super(size, design(size)); }
}
