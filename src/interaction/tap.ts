import { MathUtils } from "three";
import type { TipVessel } from "../tip-vessel.ts";

/** Bends the drag so that the first half of it covers single drops and thin streams. */
export const FINE = 2.2;

/** How far a tap is turned or a filler is pressed, from 0 to 1. */
export const turnOf = (vessel: TipVessel) => vessel.open ** (1 / FINE);

export function setTurn(vessel: TipVessel, turn: number) {
  vessel.open = MathUtils.clamp(turn, 0, 1) ** FINE;
}
