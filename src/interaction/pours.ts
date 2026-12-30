import { OpenVessel } from "../open-vessel.ts";
import { Pour } from "../pour.ts";
import type { Vessel } from "../vessel.ts";
import type { Profile } from "../volume.ts";
import type { Room } from "./carry.ts";
import type { Hands } from "./hands.ts";

/** Below this flow, in cm³ per second, nothing pours. */
const STILL = 0.01;
/** A flow that stops for less than this, in seconds, is still the same pour. */
const PAUSE = 0.3;
const SPECK: Profile = [[0, 0], [1e-6, 0], [1e-6, 1e-6]];

/** The pour of one vessel. `to` is missing while nothing is below it. */
interface Run { pour: Pour; to?: Vessel; on: boolean; volume: number; spilled: number; still: number }

/** Keeps one `Pour` for each vessel that runs out, whatever is below it, and tells `hands` when a pour starts and ends. */
export class Pours {
  private readonly hands: Hands;
  private readonly runs = new Map<Vessel, Run>();
  /** Stands in when nothing is below. Its foot is on the bench, far away, so all of it misses and lands there. */
  private readonly nowhere = new OpenVessel(SPECK, SPECK);

  constructor(hands: Hands) {
    this.hands = hands;
  }

  /** `over` names the vessel that a carried one is held over. */
  update(seconds: number, { bench, vessels }: Room, over: (vessel: Vessel) => Vessel | undefined) {
    this.nowhere.position.set(1e3, bench, 0);
    for (const [from, { pour }] of this.runs) {
      if (vessels.includes(from)) continue;
      this.hands.remove(pour);
      pour.dispose();
      this.runs.delete(from);
    }
    for (const from of vessels) {
      const flow = from.outflow, had = from.volume;
      if (!flow && !this.runs.has(from)) continue;
      const run = this.runs.get(from) ?? this.add(from), { pour } = run;
      if (flow) this.aim(run, over(from) ?? below(from, vessels));
      if (flow > STILL && !run.on) {
        Object.assign(run, { on: true, volume: 0, spilled: pour.spilled });
        this.hands.dispatchEvent({ type: "pourstart", pour, to: run.to });
      }
      pour.update(seconds);
      run.volume += had - from.volume;
      run.still = flow > STILL ? 0 : run.still + seconds;
      if (run.still > PAUSE && !pour.inFlight) this.end(run);
    }
  }

  /** Whether liquid is still on its way into a vessel. */
  reach(vessel: Vessel) {
    return [...this.runs.values()].some(({ pour, to }) => to === vessel && pour.inFlight > 0);
  }

  /** Ends every pour and takes away what is in the air. */
  reset() {
    for (const run of this.runs.values()) {
      this.end(run);
      run.pour.reset();
    }
  }

  dispose() {
    for (const { pour } of this.runs.values()) pour.dispose();
    this.nowhere.dispose();
  }

  private add(from: Vessel) {
    const run: Run = { pour: new Pour(from, this.nowhere), on: false, volume: 0, spilled: 0, still: 0 };
    this.hands.add(run.pour);
    this.runs.set(from, run);
    return run;
  }

  /** What is in the air falls into the new vessel or past it. A second `Pour` would take its own share out of the first vessel. */
  private aim(run: Run, to?: Vessel) {
    if (run.to === to) return;
    this.end(run);
    run.to = to;
    run.pour.to = to ?? this.nowhere;
  }

  private end(run: Run) {
    if (!run.on) return;
    run.on = false;
    const { pour, to, volume } = run;
    this.hands.dispatchEvent({ type: "pourend", pour, to, volume, spilled: pour.spilled - run.spilled });
  }
}

/** The vessel that catches what leaves `from`. A funnel stands higher than the flask it is in. */
function below(from: Vessel, vessels: Vessel[]) {
  const outlet = from.outlet, height = (vessel: Vessel) => vessel.getMouth(outlet.clone()).y;
  return vessels.filter((vessel) => vessel !== from && vessel.catches(outlet)).sort((a, b) => height(b) - height(a))[0] as Vessel | undefined;
}
