import { Color } from "three";
import { Beaker } from "three-glassware";
import { Act } from "../act.ts";
import { Bench } from "../bench.ts";

/** Volume of the first liquid, in mL. */
const FIRST = 75;

/** Two liquids in one beaker. */
export class Mixing extends Act {
  private readonly beaker = new Beaker();

  constructor() {
    super();
    this.scene.add(new Bench(0.42, this.beaker), this.beaker);
    this.cut({ y: 0.044, height: 0.11 });
  }

  /** Starts with 75 mL in the colour `first` and adds so many mL of the second. */
  mix(first: string, second: string, volume: number) {
    this.beaker.volume = FIRST;
    this.beaker.color.set(first);
    this.beaker.receive(volume, new Color(second));
    this.wake();
  }

  protected play() {
    return false;
  }
}
