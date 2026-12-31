/** Sizes of the kit's burette in metres: the height of its zero mark and the length that holds 1 mL. */
export const ZERO = 0.637;
export const PER_ML = 0.0102;
/** The bench lies this far below the tip of the burette. */
export const BENCH = -0.16;

/** What the burette shows when the page is scrolled to `top`, and how the camera sees it there. All lengths are in pixels. */
export interface Stop {
  top: number;
  /** In mL. */
  reading: number;
  /** Pixels to a metre. */
  scale: number;
  /** What stays at one height on the screen: the surface in the tube or the bench. */
  hold: "surface" | "bench";
  /** How far below the middle of the screen that is. */
  below: number;
  /** Where the tube stands, from the left. */
  x: number;
  /** The tube reaches `x` between these two places of the page. Without them it takes the whole way from the stop before. */
  slide?: [from: number, to: number];
}

/** How the other items stand beside the burette at real size: metres from one to the next, whether they stand on both sides, and between which places of the page they do. */
export interface Row { pitch: number; both: boolean; from: number; to: number }

/** The burette at one moment. `middle` is how high the camera points on the tube, in metres. */
interface Place { reading: number; scale: number; middle: number; x: number }

const clamp = (share: number) => Math.min(1, Math.max(0, share));
const between = (a: number, b: number, share: number) => a + (b - a) * share;
const glide = (share: number) => share * share * (3 - 2 * share);

/** Joins the stops. The answer tells the place for any scroll position. */
export function trace(stops: Stop[]) {
  const middles = stops.map(({ reading, below, scale, hold }) => (hold === "bench" ? BENCH : ZERO - reading * PER_ML) + below / scale);
  return (top: number): Place => {
    const passed = stops.filter((stop) => stop.top <= top).length, i = Math.max(0, passed - 1), j = Math.min(passed, stops.length - 1);
    const a = stops[i], b = stops[j], share = clamp((top - a.top) / Math.max(1, b.top - a.top));
    return {
      reading: between(a.reading, b.reading, share),
      middle: between(middles[i], middles[j], share),
      x: between(a.x, b.x, b.slide ? glide(clamp((top - b.slide[0]) / (b.slide[1] - b.slide[0]))) : share),
      scale: a.scale * (b.scale / a.scale) ** share,
    };
  };
}
