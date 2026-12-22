import { Vector3 } from "three";
import { Pour } from "../pour.ts";
import type { Vessel } from "../vessel.ts";
import type { Hands } from "./hands.ts";
import { Outline } from "./outline.ts";

/** Below this flow, in cm³ per second, nothing pours. */
const STILL = 0.01;
/** A flow that stops for less than this, in seconds, is still the same pour. */
const PAUSE = 0.3;

interface Running { pour: Pour; volume: number; on: boolean; still: number }

/** Keeps a `Pour` for each vessel that runs out over another one, and tells `hands` when one starts and ends. */
export class Pours {
  private readonly hands: Hands;
  private readonly running: Running[] = [];

  constructor(hands: Hands) {
    this.hands = hands;
  }

  /** `over` names the vessel that a carried one is held over. */
  update(seconds: number, vessels: Vessel[], over: (vessel: Vessel) => Vessel | undefined) {
    const targets = new Map(vessels.map((from) => [from, from.outflow > 0 ? over(from) ?? catcher(from, vessels) : undefined]));
    for (const [from, to] of targets) {
      if (!to || this.running.some(({ pour }) => pour.from === from && pour.to === to)) continue;
      const pour = new Pour(from, to);
      this.hands.add(pour);
      this.running.push({ pour, volume: 0, on: false, still: 0 });
    }
    for (const run of this.running) {
      const { pour } = run, { from, to } = pour, flow = from.outflow, aimed = targets.get(from) === to, open = aimed && flow > STILL, had = from.volume;
      if (open && !run.on) {
        Object.assign(run, { on: true, volume: 0 });
        this.hands.dispatchEvent({ type: "pourstart", pour });
      }
      // Drops on their way still land, but a vessel may only empty into what is below it now.
      pour.visible = !flow || aimed;
      if (pour.visible) pour.update(seconds);
      run.volume += had - from.volume;
      run.still = open ? 0 : run.still + seconds;
      if (run.on && run.still > PAUSE) {
        run.on = false;
        this.hands.dispatchEvent({ type: "pourend", pour, volume: run.volume });
      }
    }
  }

  dispose() {
    for (const { pour } of this.running) pour.dispose();
  }
}

/** The vessel whose mouth is under the outlet of `from`. */
function catcher(from: Vessel, vessels: Vessel[]) {
  const outlet = from.outlet;
  return vessels.find((to) => {
    const { x, y, z } = to.getWorldPosition(new Vector3());
    return to !== from && outlet.y > y && Math.hypot(outlet.x - x, outlet.z - z) < new Outline(to).mouth;
  });
}
