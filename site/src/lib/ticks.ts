/** A scale that reads well up to `max`: the distance between two lines, how many lines there are to a number, and the smallest step. */
export function ticks(max: number) {
  const power = 10 ** Math.floor(Math.log10(max)), lead = max / power;
  const [number, line] = lead <= 1 ? [0.2, 0.05] : lead <= 2.5 ? [0.5, 0.1] : lead <= 5 ? [1, 0.1] : [1, 0.2];
  const round = (value: number) => Number((value * power).toPrecision(3));
  return { line: round(line), linesPerNumber: Math.round(number / line), step: round(line / 10) };
}
