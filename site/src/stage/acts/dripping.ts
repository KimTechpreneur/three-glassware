import { Beaker, Burette, ConicalFlask, Pipette, Pour } from "three-glassware";
import { Act } from "../act.ts";
import { Bench } from "../bench.ts";
import { inTurn } from "../in-turn.ts";

/** A burette or a pipette lets liquid down into a glass below it. */
export class Dripping extends Act {
  readonly from: Burette | Pipette;
  readonly to: ConicalFlask | Beaker;
  private readonly pour: Pour;
  private readonly full: number;

  static async make(kind: "burette" | "pipette") {
    return new Dripping(...await (kind === "burette" ? inTurn(() => new Burette(), () => new ConicalFlask()) : inTurn(() => new Pipette(), () => new Beaker())));
  }

  private constructor(from: Burette | Pipette, to: ConicalFlask | Beaker) {
    super();
    const burette = from instanceof Burette;
    this.from = from;
    this.to = to;
    this.pour = new Pour(from, to);
    this.full = burette ? from.capacity - 8 : 25;
    this.from.position.y = burette ? 0.158 : 0.1;
    this.scene.add(new Bench(0.42, this.to), this.to, this.from, this.pour);
    this.cut(burette ? { y: 0.135, height: 0.3, width: 0.12 } : { y: 0.17, height: 0.38, width: 0.12 });
    this.fill();
  }

  /** How far the tap or the filler is open, from 0 to 1. */
  get open() { return this.from.open; }
  set open(share: number) {
    this.from.open = share;
    this.wake();
  }

  set colour(colour: string) {
    this.from.color.set(colour);
    this.to.color.set(colour);
    this.wake();
  }

  /** Starts again. */
  fill() {
    this.from.volume = this.full;
    this.to.volume = 0;
    this.pour.reset();
    this.open = 0;
  }

  protected play(seconds: number) {
    this.pour.update(seconds);
    return this.from.outflow > 0;
  }
}
