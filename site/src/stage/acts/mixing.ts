import { Color } from "three";
import { Beaker } from "three-glassware";
import { Act } from "../act.ts";
import { Ground } from "../ground.ts";

/** Volume of the first liquid, in mL. */
const FIRST = 100;

/** Two liquids in one beaker. */
export class Mixing extends Act {
  private readonly beaker = new Beaker();
  private readonly second: Color;

  /** `second` is the colour that is added. */
  constructor(second: string) {
    super();
    this.second = new Color(second);
    this.beaker.volume = FIRST;
    this.scene.add(new Ground(this.beaker, 0.034), this.beaker);
    this.cut({ y: 0.044, height: 0.11 });
  }

  /** Starts with the colour `first` and adds so many mL of the second. */
  mix(first: string, volume: number) {
    this.beaker.volume = FIRST;
    this.beaker.color.set(first);
    this.beaker.receive(volume, this.second);
    this.wake();
  }

  protected play() {
    return false;
  }
}
