import { Vector3 } from "three";
import { Beaker, ConicalFlask } from "three-glassware";
import { Act } from "../act.ts";
import { Bench } from "../bench.ts";
import { join, pourAngle } from "../pouring.ts";
import { Spring } from "../spring.ts";
import { Wall } from "../wall.ts";

/** Volumes in mL, and the flow that a careful hand aims for, in mL a second. */
const FULL = 150;
const ENOUGH = 120;
const STEADY = 13;
/** Where the lip stays: just above the mouth of the flask. */
const LIP = new Vector3(0.012, 0.16, 0);
/** Tilts in radians: the start of a pour, a pour in full flow and the most a slider allows. */
const READY = 0.32;
const POURING = 0.8;
export const STEEPEST = 1.6;

/** A beaker that pours into a flask, fills up again and pours once more, until somebody takes the slider. */
export class Pouring extends Act {
  readonly beaker = new Beaker();
  readonly flask = new ConicalFlask();
  private readonly pour = join(this.beaker, this.flask);
  private readonly wall = new Wall();
  private readonly angle = new Spring(READY, 6);
  private byHand = false;
  private rested = 0;
  private spiltBefore = 0;

  constructor() {
    super();
    this.scene.add(this.wall, new Bench(0.42, this.flask), this.flask, this.beaker, this.pour);
    this.wall.uniforms.edge.value = 0.9;
    this.cut({ x: 0.034, y: 0.128, width: 0.2, height: 0.285 });
    this.fill();
  }

  /** The tilt in radians. Setting it takes the beaker out of the automatic hand. */
  get tilt() { return this.angle.value; }
  set tilt(radians: number) {
    this.byHand = true;
    this.angle.goal = radians;
    this.wake();
  }

  set colour(colour: string) {
    this.beaker.color.set(colour);
    this.flask.color.set(colour);
    this.wake();
  }

  /** The tilt at which the beaker starts to pour what is in it now, in radians. */
  get early() { return pourAngle(this.beaker); }

  /** What fell beside the flask since the beaker was filled, in mL. */
  get missed() { return this.pour.spilled - this.spiltBefore; }

  /** Starts again with a full beaker and an empty flask. */
  fill() {
    this.byHand = false;
    this.rested = 0;
    this.beaker.volume = FULL;
    this.flask.volume = 0;
    this.spiltBefore = this.pour.spilled;
    this.angle.jump(READY);
    this.wake();
  }

  protected play(seconds: number) {
    if (!this.byHand && !this.calm) this.act(seconds);
    const turning = this.angle.step(seconds);
    this.beaker.tip(this.angle.value, LIP);
    this.pour.update(seconds);
    this.wall.uniforms.time.value += seconds;
    this.wall.shade(this.beaker, 0.03, -0.018);
    return turning || this.beaker.outflow > 0 || (!this.byHand && !this.calm);
  }

  private act(seconds: number) {
    if (this.flask.volume < ENOUGH) {
      // Tip further only while the stream is thin.
      if (this.beaker.outflow < STEADY) this.angle.goal += seconds * 0.35;
      return;
    }
    this.angle.goal = 0;
    this.rested += seconds;
    if (this.rested > 5) this.fill();
  }

  /** A pour caught halfway. */
  protected override rest() {
    this.beaker.volume = 110;
    this.flask.volume = 40;
    this.angle.jump(POURING);
    this.play(0);
  }
}
