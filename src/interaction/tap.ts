import { MathUtils } from "three";
import { Dropper } from "../dropper.ts";
import { Funnel } from "../funnel.ts";
import { Pipette } from "../pipette.ts";
import { TipVessel } from "../tip-vessel.ts";
import type { Vessel } from "../vessel.ts";

/** Bends the drag so that the first half of it covers single drops and thin streams. */
const FINE = 2.2;

/** How far a tap is turned or a filler is pressed, from 0 to 1. */
export const turnOf = (vessel: TipVessel) => vessel.open ** (1 / FINE);

export function setTurn(vessel: TipVessel, turn: number) {
  vessel.open = MathUtils.clamp(turn, 0, 1) ** FINE;
}

/** Whether it empties while a hand squeezes it, and shuts when it is let go. */
export const squeezed = (vessel: Vessel) => vessel instanceof Pipette || vessel instanceof Dropper;

/** Whether it has nothing that a hand could turn, press or carry. */
export const fixed = (vessel: Vessel) => vessel instanceof Funnel;

/** Whether it hangs in a stand, so that others can go under it. */
export const hangs = (vessel: Vessel) => vessel instanceof TipVessel && !fixed(vessel);
