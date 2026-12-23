import { Group, Vector3, type Object3DEventMap } from "three";
import { Splash } from "./splash.ts";
import { Stream } from "./stream.ts";
import type { Contents, Jet, Vessel } from "./vessel.ts";
import { dropVolume } from "./water.ts";

/** Drops that follow each other faster than this, per second, run together into a stream. */
const FASTEST_DRIP = 8;
/** The longest step, and the most that one frame may take, in seconds. A page that was hidden should not empty the vessel at once. */
const STEP = 0.1;
const LONGEST = 0.5;
/** Pace of the ripples, in m/s, and seconds between the splashes of a stream. */
const RIPPLE = 0.12;
const SPLASH_GAP = 0.24;

export interface PourEvents extends Object3DEventMap {
  /** A single drop has landed in the vessel below. `volume` is in cm³. */
  drop: { volume: number };
}

const newJet = (): Jet => ({ crest: new Vector3(), lip: new Vector3(), velocity: new Vector3(), flat: 1, tip: 0, clings: false });
const moved = new Vector3();

/**
 * Carries liquid from one vessel to another, as a stream or as drops. What misses the vessel below is lost.
 * Add it anywhere in the scene and call `update` every frame.
 */
export class Pour extends Group<PourEvents> {
  readonly from: Vessel;
  /** The vessel below. It may change while liquid is in the air, which then falls into the new one or past it. */
  to: Vessel;
  /** Liquid lost so far, in cm³: what missed, and what ran over when the vessel below was full. */
  spilled = 0;
  private readonly jet = newJet();
  private readonly over = newJet();
  private readonly falling = new Stream(this.land.bind(this));
  /** What runs down the outside of a full vessel. */
  private readonly running = new Stream(() => {});
  private readonly splash = new Splash();
  /** The part of the next drop that hangs from the lip. It still counts as liquid in the vessel. */
  private hanging = 0;
  /** What the falling liquid is made of, if that is known. */
  private load?: Contents;
  /** What ran over in this step. */
  private surplus = 0;
  private unit = 1;
  private ring = { age: 1, strength: 0 };
  /** Seconds since the last splash. */
  private quiet = 1;
  /** Where the lip was, and how fast it is being carried. */
  private readonly last = new Vector3(NaN);
  private readonly carried = new Vector3();

  constructor(from: Vessel, to: Vessel) {
    super();
    this.from = from;
    this.to = to;
    this.add(this.falling, this.running);
  }

  /** Volume that has left one vessel and not landed yet, in cm³. */
  get inFlight() { return this.falling.volume; }

  // Drops and stream are placed in world space, so the parents must not move them.
  override updateMatrixWorld() {
    this.matrixWorld.identity();
    for (const child of this.children) child.updateMatrixWorld(true);
  }

  /** Moves everything on by `seconds`. */
  update(seconds: number) {
    for (let left = Math.min(seconds, LONGEST); left > 1e-6; left -= STEP) this.step(Math.min(left, STEP));
  }

  /** Takes away what is in the air and counts what is lost from zero again, for a scene that starts over. */
  reset() {
    this.falling.reset();
    this.running.reset();
    this.hanging = this.surplus = this.spilled = 0;
    this.load = undefined;
  }

  private step(dt: number) {
    const { from, to, jet, falling } = this;
    this.unit = from.getWorldScale(moved).y || 1e-9;
    from.aim(jet);
    this.carry(dt);
    falling.pass(dt, this.unit);
    const flow = from.outflow, full = dropVolume(jet.tip);
    if (flow > 0) falling.match(from);
    if (flow > FASTEST_DRIP * full) {
      this.hanging = 0;
      falling.feed(jet, this.carryOff(from.drain(dt)), dt);
    } else {
      falling.stop(jet);
      this.drip(flow, full, dt);
    }
    falling.land(to);
    if (!falling.volume) this.load = undefined;
    falling.draw(jet, to, this.hanging, full);
    this.splash.draw(falling, to, dt, this.unit);
    falling.drawn();
    this.runOver(dt);
    this.spread(dt);
  }

  override dispose() {
    this.dispatchEvent({ type: "dispose" });
    this.falling.dispose();
    this.running.dispose();
  }

  /** Adds the speed at which the lip itself is being moved, evened out over a few frames. */
  private carry(dt: number) {
    const { last, carried, jet } = this;
    if (last.x === last.x) carried.lerp(moved.subVectors(jet.lip, last).divideScalar(dt).clampLength(0, this.unit), 1 - Math.exp(-25 * dt));
    last.copy(jet.lip);
    jet.velocity.add(carried);
  }

  private drip(flow: number, full: number, dt: number) {
    const { from, jet } = this;
    this.hanging = flow || jet.clings ? this.hanging + flow * dt : 0;
    const volume = Math.min(full, from.volume);
    if (!flow || this.hanging < volume) return;
    this.hanging -= volume;
    from.volume -= volume;
    jet.velocity.copy(this.carried);
    this.falling.drop(jet, this.carryOff(volume), Math.min(dt, this.hanging / flow));
  }

  /** Notes what `volume` that just left is made of, and returns it. */
  private carryOff(volume: number) {
    const part = this.from.contents?.clone();
    if (part) part.volume = volume;
    this.load = this.load?.add(part ?? volume) ?? part;
    return volume;
  }

  private land(volume: number, whole: boolean, caught: boolean, at: Vector3, speed: number) {
    const { to, ring } = this, part = this.load?.take(volume);
    const lost = caught ? to.receive(volume, this.falling.color, part) : volume;
    this.spilled += lost;
    if (caught) this.surplus += lost;
    if (whole || this.quiet > SPLASH_GAP) {
      this.quiet = 0;
      this.splash.burst(at, speed, this.unit, caught ? to : undefined);
      if (caught) {
        ring.age = 0;
        ring.strength = whole ? 1 : 0.8;
        to.ripple(0, ring.strength, at);
      }
    }
    if (whole && caught) this.dispatchEvent({ type: "drop", volume });
  }

  /** Lets what does not fit run down the outside of the full vessel. */
  private runOver(dt: number) {
    const { running, over, to } = this;
    if (!this.surplus && !running.volume) return;
    to.overflow(over);
    running.pass(dt, this.unit);
    if (this.surplus) {
      running.match(to);
      running.feed(over, this.surplus, dt, false);
    } else running.stop(over);
    this.surplus = 0;
    running.land(to);
    running.draw(over, to);
    running.drawn();
  }

  private spread(dt: number) {
    const { ring } = this;
    ring.age += dt;
    this.quiet += dt;
    if (ring.age < 1) this.to.ripple(ring.age * RIPPLE, ring.strength * Math.exp(-ring.age * 5));
  }
}
