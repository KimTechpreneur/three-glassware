import { Beaker, ConicalFlask, RoundBottomFlask, type Vessel } from "three-glassware";
import { Act } from "../act.ts";
import { Bench } from "../bench.ts";

/** The same glass on both sides of the burette, so two kinds of light can be compared. On small screens there is one of each. */
export class Pairs extends Act {
  private readonly glass: Vessel[] = [];

  constructor(both: boolean) {
    super();
    const sides = both ? [-1, 1] : [1], places = both ? [0.092, 0.19, 0.294] : [0, 0.105, 0.21];
    for (const side of sides) {
      [new ConicalFlask(), new Beaker(), new RoundBottomFlask()].forEach((vessel, i) => {
        vessel.volume = [130, 150, 170][i];
        vessel.position.x = side * places[i];
        this.glass.push(vessel);
      });
    }
    this.scene.add(new Bench(1, ...this.glass), ...this.glass);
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
