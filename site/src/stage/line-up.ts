import { MathUtils, type Scene } from "three";
import { Shade, type Vessel } from "three-glassware";
import { facts, make } from "@/content/items.ts";
import { LEFT, RIGHT } from "@/content/line-up.ts";
import { SIZES } from "@/content/sizes.ts";
import { idle } from "@/lib/idle.ts";
import { Bench } from "./bench.ts";
import { BENCH, type Row } from "./path.ts";
import { Spring } from "./spring.ts";

const NAMES = [...RIGHT, ...LEFT];

/** The other items of the kit, on one bench with the burette of the page. */
export class LineUp {
  private readonly items: { vessel: Vessel; foot: number; column: number }[] = [];
  private readonly bench = new Bench(1.9);
  private row: Row = { scale: 1, pitch: 0.11, both: true };
  /** Goes to 1 when all of them are made, so they come up together. */
  private readonly risen = new Spring(0, 5);
  /** How much of it can be seen, from 0 to 1. */
  here = 0;

  /** Makes the items one after another, in moments when the page has nothing else to do. */
  async fill(scene: Scene, colour: () => string, compile: () => Promise<unknown>) {
    this.bench.visible = false;
    this.bench.position.y = BENCH;
    scene.add(this.bench);
    for (const [i, name] of NAMES.entries()) {
      await idle();
      const vessel = await make(name), size = SIZES[name][0];
      vessel.visible = false;
      vessel.volume = facts(name, size).full * 0.6;
      vessel.color.set(colour());
      this.bench.add(new Shade(vessel));
      scene.add(vessel);
      await compile();
      this.items.push({ vessel, foot: BENCH - facts(name, size).low, column: i });
    }
    this.risen.goal = 1;
  }

  /** Metres from one item to the next. */
  get pitch() { return this.row.pitch; }

  arrange(row: Row) {
    this.row = row;
  }

  set colour(colour: string) {
    for (const { vessel } of this.items) vessel.color.set(colour);
  }

  /** Lets the items rise onto the bench as the camera moves away. They wait below it, clear of the words. Returns whether they still move. */
  show(scale: number, seconds: number, calm: boolean) {
    const moving = this.risen.step(seconds);
    if (calm) this.risen.jump(this.risen.goal);
    const { pitch, both } = this.row, sunk = Math.max(MathUtils.smoothstep(scale / this.row.scale, 1.1, 2), 1 - this.risen.value);
    this.here = 1 - sunk;
    this.bench.visible = this.here > 0;
    for (const { vessel, foot, column } of this.items) {
      const side = both && column >= RIGHT.length ? -1 : 1, place = side < 0 ? column - RIGHT.length + 1 : column + 1;
      vessel.visible = this.here > 0;
      vessel.position.set(side * place * pitch, foot - sunk * 0.9, 0);
    }
    return moving;
  }
}
