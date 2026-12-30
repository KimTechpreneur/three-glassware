import type { ItemName } from "./sizes.ts";

/** What stands on the bench beside the burette, and how many places to the right of it: on wide screens on both sides, and on small ones on one. */
export const LINE_UP: { name: ItemName; wide: number; small?: number }[] = [
  { name: "ReagentBottle", wide: -3, small: 5 },
  { name: "RoundBottomFlask", wide: -2, small: 3 },
  { name: "Beaker", wide: -1, small: 1 },
  { name: "SeparatingFunnel", wide: 1, small: 2 },
  { name: "MeasuringCylinder", wide: 2, small: 4 },
  // It is as tall as the burette, so on small screens it would stand in the words.
  { name: "Pipette", wide: 3 },
];
