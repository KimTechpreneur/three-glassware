import { MathUtils } from "three";
import { Shade, type Vessel } from "three-glassware";
import { facts, make } from "@/content/items.ts";
import { LINE_UP } from "@/content/line-up.ts";
import { SIZES } from "@/content/sizes.ts";
import { idle, nextFrame } from "@/lib/idle.ts";
import type { Act } from "./act.ts";
import { Bench } from "./bench.ts";
import { BENCH, type Row } from "./path.ts";
import { Spring } from "./spring.ts";

/** The other items of the kit, on one bench with the burette of the page. */
export class LineUp {
  private readonly items: { vessel: Vessel; shade: Shade; foot: number; wide: number; small?: number }[] = [];
  private readonly bench = new Bench(1.9);
  private row!: Row;
  /** All of them are made. */
  ready = false;
  /** The light on them, from 0 to 1. */
  readonly glow = new Spring(0, 5);

  /** Makes the items one after another, in moments when the page has nothing else to do. */
  async fill(act: Act, colour: () => string) {
    const { scene } = act;
    this.bench.visible = false;
    this.bench.position.y = BENCH;
    scene.add(this.bench);
    await act.prepare!(this.bench);
    for (const { name, ...places } of LINE_UP) {
      await act.settled!();
      await idle();
      const vessel = await make(name), size = SIZES[name][0];
      vessel.visible = false;
      vessel.volume = facts(name, size).full * 0.6;
      vessel.color.set(colour());
      await nextFrame();
      const shade = new Shade(vessel);
      shade.position.y = BENCH;
      shade.visible = false;
      scene.add(shade, vessel);
      await act.prepare!(vessel);
      await act.prepare!(shade);
      this.items.push({ vessel, shade, foot: BENCH - facts(name, size).low, ...places });
    }
    this.ready = true;
  }

  arrange(row: Row) {
    this.row = row;
  }

  set colour(colour: string) {
    for (const { vessel } of this.items) vessel.color.set(colour);
  }

  /** Whether they stand on both sides of the burette, and the words of the page too. */
  get apart() { return this.row.both; }
  /** How far their light goes on the wall. On small screens it stays below the words. */
  get reach() { return this.apart ? 7 : 4; }

  /** Whether the page is at their section when it is scrolled to `top`. */
  near(top: number) { return top > this.row.from && top < this.row.to; }

  /** Shows the items while the page is at their section. Returns whether their light still changes. */
  show(top: number, seconds: number, calm: boolean) {
    const { pitch, both, from, to } = this.row, here = this.ready && this.near(top);
    this.glow.goal = here ? MathUtils.smoothstep(Math.min(top - from, to - top), 0, (to - from) / 6) : 0;
    if (calm) this.glow.jump(this.glow.goal);
    this.bench.visible = here;
    for (const { vessel, shade, foot, wide, small } of this.items) {
      const place = both ? wide : small;
      vessel.visible = shade.visible = !!place && here;
      if (place) vessel.position.set(place * pitch, foot, 0);
    }
    return this.glow.step(seconds);
  }
}
