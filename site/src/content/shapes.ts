import type { ItemName } from "./sizes.ts";

/** Glasses that show best how the same volume stands at different heights. Small screens show the first three. */
export const SHAPES = ["MeasuringCylinder", "ConicalFlask", "PetriDish", "RoundBottomFlask", "Beaker"] as const satisfies ItemName[];
