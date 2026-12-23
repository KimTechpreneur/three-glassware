import { Vector3 } from "three";
import { Beaker, OpenVessel, type Pour, type Burette, type Pipette, type Vessel } from "three-glassware";
import { Act } from "../act.ts";
import { Bench } from "../bench.ts";
import { join, pourAngle } from "../pouring.ts";
import { Spring } from "../spring.ts";
import { Wall } from "../wall.ts";

/** The part of an item to show, in metres, and whether there is a lit wall behind it. */
export interface SpecimenView { height: number; y: number; lamp?: boolean }

const Z = new Vector3(0, 0, 1);

/** One item on its own. It fills, tips and drips as the page asks. */
export class Specimen extends Act {
  readonly vessel: Vessel;
  private readonly share = new Spring(0.5, 4);
  private readonly tilt = new Spring(0, 7);
  private readonly marked: number;
  private readonly middle: Vector3;
  /** Catches what falls, out of sight, so a drop has somewhere to go. */
  private readonly pour?: Pour;

  /** `marked` is what the item is marked to, in mL. */
  constructor(vessel: Vessel, marked: number, view: SpecimenView) {
    super();
    this.vessel = vessel;
    this.marked = marked;
    this.middle = new Vector3(0, view.y, 0);
    this.scene.add(vessel);
    this.cut({ y: view.y, height: view.height, ...(vessel instanceof OpenVessel ? {} : { pitch: 0, yaw: 0 }) });
    if (vessel instanceof OpenVessel) {
      this.scene.add(new Bench(0.42, vessel));
    } else {
      const below = new Beaker();
      below.position.y = -view.height;
      this.pour = join(vessel, below);
      this.scene.add(this.pour);
    }
    if (view.lamp) {
      const wall = new Wall();
      wall.uniforms.pool.value.set(Math.min(0.02, view.height * 0.12), view.y + view.height * 0.08);
      wall.uniforms.reach.value = view.height / 0.14;
      wall.uniforms.edge.value = 0.9;
      this.scene.add(wall);
    }
    this.level();
  }

  /** What the marks say it holds, in mL. */
  get volume() { return "reading" in this.vessel ? this.marked - (this.vessel as Burette).reading : this.vessel.volume; }

  /** The furthest it can be tipped without pouring, in radians. */
  get steepest() { return this.vessel instanceof OpenVessel ? pourAngle(this.vessel) : 0; }

  /** Glides to a share of what it is marked to, from 0 to 1. */
  fill(share: number) {
    // It may have dripped since the last time.
    this.share.jump(this.volume / this.marked);
    this.share.goal = share;
    this.wake();
  }

  /** Tips it, in radians, and lifts it off the bench. */
  tip(radians: number) {
    this.tilt.goal = radians;
    this.wake();
  }

  /** Opens the tap of a burette or the filler of a pipette, from 0 to 1. */
  set open(share: number) {
    if (!(this.vessel instanceof OpenVessel)) (this.vessel as Burette | Pipette).open = share;
    this.wake();
  }

  set colour(colour: string) {
    this.vessel.color.set(colour);
    this.wake();
  }

  protected override rest() {
    this.share.jump(this.share.goal);
    this.tilt.jump(this.tilt.goal);
    this.level();
  }

  protected play(seconds: number) {
    const { vessel, middle } = this, filling = this.share.step(seconds), turning = this.tilt.step(seconds);
    if (filling) this.level();
    this.pour?.update(seconds);
    vessel.rotation.z = this.tilt.value;
    vessel.position.copy(middle).applyAxisAngle(Z, this.tilt.value).negate().add(middle);
    vessel.position.y += Math.sin(this.tilt.value) * 0.03;
    return filling || turning || (!!this.pour && vessel.outflow > 0);
  }

  /** Brings the liquid to the mark for `share`. */
  private level() {
    const volume = this.marked * this.share.value;
    if ("reading" in this.vessel) (this.vessel as Burette).reading = this.marked - volume;
    else this.vessel.volume = volume;
  }
}
