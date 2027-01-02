import { Beaker, ConicalFlask, RoundBottomFlask, type Vessel } from "three-glassware";
import { Act } from "../act.ts";
import { Bench } from "../bench.ts";
import { inTurn } from "../in-turn.ts";

/** The same glass on both sides of the burette, so two kinds of light can be compared. On small screens there is one of each. */
export class Pairs extends Act {
  private readonly glass: Vessel[];

  static async make(both: boolean) {
    const three = [() => new ConicalFlask(), () => new Beaker(), () => new RoundBottomFlask()];
    const glass = await inTurn(...three, ...(both ? three : []));
    return new Pairs(glass, ...await inTurn(() => new Bench(1, ...glass)));
  }

  private constructor(glass: Vessel[], bench: Bench) {
    super();
    const both = glass.length > 3, places = both ? [0.092, 0.19, 0.294] : [0, 0.105, 0.21];
    this.glass = glass;
    glass.forEach((vessel, i) => {
      vessel.volume = [130, 150, 170][i % 3];
      vessel.position.x = (i < 3 ? 1 : -1) * places[i % 3];
    });
    this.scene.add(bench, ...this.glass);
    this.cut({ y: 0.072, height: 0.19, yaw: 0, pitch: 0.09 });
  }

  set colour(colour: string) {
    for (const vessel of this.glass) vessel.color.set(colour);
    this.wake();
  }

  protected play() {
    return false;
  }
}
