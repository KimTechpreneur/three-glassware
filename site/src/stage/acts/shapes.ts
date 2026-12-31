import { Beaker, ConicalFlask, MeasuringCylinder, PetriDish, RoundBottomFlask, type Vessel } from "three-glassware";
import { SHAPES } from "@/content/shapes.ts";
import { Act } from "../act.ts";
import { Bench } from "../bench.ts";
import { inTurn } from "../in-turn.ts";
import { Spring } from "../spring.ts";

const MAKE = { MeasuringCylinder: () => new MeasuringCylinder(100), ConicalFlask: () => new ConicalFlask(100), PetriDish: () => new PetriDish(), RoundBottomFlask: () => new RoundBottomFlask(100), Beaker: () => new Beaker(100) };
/** Metres from one glass to the next. */
const PITCH = 0.118;

/** Glasses of different shapes that always hold the same volume. */
export class Shapes extends Act {
  private readonly glass: Vessel[];
  private readonly held = new Spring(0, 9);

  static async make(count: number) {
    return new Shapes(await inTurn(...SHAPES.slice(0, count).map((name) => MAKE[name])));
  }

  private constructor(glass: Vessel[]) {
    super();
    const count = glass.length;
    this.glass = glass;
    glass.forEach((vessel, i) => {
      vessel.closed = false;
      vessel.position.x = (i - (count - 1) / 2) * PITCH;
    });
    this.scene.add(new Bench(PITCH * (count + 1), ...this.glass), ...this.glass);
    this.cut({ y: 0.112, height: 0.262, width: PITCH * count, yaw: 0, pitch: 0.13 });
  }

  /** What each of them holds, in mL. */
  set volume(ml: number) {
    this.held.goal = ml;
    this.wake();
  }

  set colour(colour: string) {
    for (const vessel of this.glass) vessel.color.set(colour);
    this.wake();
  }

  /** How high the surface stands in one of them, in mm above the bench. Small screens have fewer of them. */
  height(which: number) { return (this.glass[which]?.level ?? 0) * 1000; }

  protected override rest() {
    this.held.jump(this.held.goal);
    this.pour();
  }

  protected play(seconds: number) {
    const moving = this.held.step(seconds);
    if (this.calm) this.held.jump(this.held.goal);
    this.pour();
    return moving;
  }

  private pour() {
    for (const vessel of this.glass) {
      vessel.volume = this.held.value;
      vessel.updateMatrixWorld();
    }
  }
}
