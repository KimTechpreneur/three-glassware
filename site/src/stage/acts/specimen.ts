import { Vector3 } from "three";
import { Beaker, OpenVessel, Pour, type Burette, type Pipette, type Vessel } from "three-glassware";
import { Act } from "../act.ts";
import { Ground } from "../ground.ts";
import { Spring } from "../spring.ts";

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

  /** `marked` is what the item is marked to, in mL, and `height` and `y` are the part of it to show, in metres. */
  constructor(vessel: Vessel, marked: number, view: { height: number; y: number }) {
    super();
    this.vessel = vessel;
    this.marked = marked;
    this.middle = new Vector3(0, view.y, 0);
    this.scene.add(vessel);
    this.cut({ y: view.y, height: view.height, ...(vessel instanceof OpenVessel ? {} : { pitch: 0, yaw: 0 }) });
    if (vessel instanceof OpenVessel) {
      this.scene.add(new Ground(vessel, 0.034));
    } else {
      const below = new Beaker();
      below.position.y = -view.height;
      this.pour = new Pour(vessel, below);
      this.scene.add(this.pour);
    }
    this.level();
  }

  /** What the marks say it holds, in mL. */
  get volume() { return "reading" in this.vessel ? this.marked - (this.vessel as Burette).reading : this.vessel.volume; }

  /** Glides to a share of what it is marked to, from 0 to 1. */
  fill(share: number) {
    // It may have dripped since the last time.
    this.share.jump(this.volume / this.marked);
    this.share.goal = share;
    this.wake();
  }

  /** Tips it, in radians, round the middle of the view. */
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
    return filling || turning || (!!this.pour && vessel.outflow > 0);
  }

  /** Brings the liquid to the mark for `share`. */
  private level() {
    const volume = this.marked * this.share.value;
    if ("reading" in this.vessel) (this.vessel as Burette).reading = this.marked - volume;
    else this.vessel.volume = volume;
  }
}
