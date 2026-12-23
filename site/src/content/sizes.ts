/** Every item of the kit with its sizes, the usual one first: in mL, or in mm across for funnels and dishes. */
export const SIZES = {
  Beaker: [250, 50, 100, 150, 400, 600, 1000],
  ConicalFlask: [250, 50, 100, 500, 1000],
  MeasuringCylinder: [100, 25, 50, 250, 500, 1000],
  VolumetricFlask: [100, 50, 250, 500, 1000],
  Burette: [50],
  Pipette: [25],
  SeparatingFunnel: [250, 100, 500],
  Dropper: [1.5],
  RoundBottomFlask: [250, 50, 100, 500, 1000, 2000],
  TestTube: [20, 70, 100],
  ReagentBottle: [250, 100, 500],
  Funnel: [70, 35],
  PetriDish: [100],
  WatchGlass: [80, 60, 100],
} as const;

export type ItemName = keyof typeof SIZES;

/** Funnels and dishes are sold by their width. */
export const isWide = (name: ItemName) => name === "Funnel" || name === "PetriDish" || name === "WatchGlass";

/** The sizes of an item in words. */
export function range(name: ItemName) {
  const sizes: readonly number[] = SIZES[name], least = Math.min(...sizes), most = Math.max(...sizes);
  return `${least === most ? "" : `${least} to `}${most}\u00a0${isWide(name) ? "mm" : "mL"}`;
}

/** What the kit says about one size: how much it holds to the brim, in mL, and where it begins and ends above its origin, in metres. */
export interface Measure { brim: number; low: number; high: number }
