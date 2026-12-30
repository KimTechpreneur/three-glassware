import { Vector3 } from "three";
import { Beaker, OpenVessel, Pour, type Burette, type Dropper, type Vessel } from "three-glassware";
import { Act } from "../act.ts";
import { Bench } from "../bench.ts";
import { pourAngle } from "../pouring.ts";
import { Spring } from "../spring.ts";
import { Wall } from "../wall.ts";

/** The part of an item to show: the height of the picture and of its middle, in metres, and how far the camera looks down, in radians. Without a middle it stays with the surface. */
export interface SpecimenView { height: number; y?: number; pitch?: number }

/** An item as it is sold, in mL or in mm across. */
export type Sized = Vessel & { readonly size: number };

const Z = new Vector3(0, 0, 1);

/** One item on its own. It fills, tips and drips as the page asks. */
export class Specimen extends Act {
  vessel!: Sized;
  private readonly share: Spring;
  private readonly tilt = new Spring(0, 7);
  private readonly middle = new Vector3();
  private readonly wall?: Wall;
  private view!: SpecimenView;
  private full = 0;
  /** Catches what falls, out of sight, so a drop has somewhere to go. */
  private pour?: Pour;

  /** `full` is the volume that it can be filled to, in mL, and `share` how much of that it holds at first. `lamp` puts a lit wall behind it. */
  constructor(vessel: Sized, full: number, view: SpecimenView, { lamp = false, share = 0.5 } = {}) {
    super();
    this.share = new Spring(share, 4);
    if (lamp) this.wall = new Wall();
    this.put(vessel, full, view);
    this.settle();
  }

  /** Takes another item, and glides to its size. */
  put(vessel: Sized, full: number, view: SpecimenView) {
    const { scene, middle, wall } = this;
    this.empty();
    this.vessel = vessel;
    this.full = full;
    this.pour = undefined;
    scene.add(vessel);
    if (vessel instanceof OpenVessel) scene.add(new Bench(Math.max(0.42, view.height * 2), vessel));
    else {
      const below = new Beaker(1000);
      below.position.y = -0.4;
      this.open = 0;
      this.pour = new Pour(vessel, below);
      scene.add(this.pour);
    }
    if (wall) scene.add(wall);
    this.level();
    this.show(view);
    middle.y = this.shot.y.goal;
  }

  /** Glides to another part of the item. */
  show(view: SpecimenView) {
    const { height, y = this.vessel.level, pitch = 0.1 } = view, tips = this.vessel instanceof OpenVessel;
    this.view = view;
    this.direct({ y, height, yaw: tips ? 0.12 : 0, pitch: tips ? pitch : 0 });
  }

  /** What it holds, in mL. A burette counts what lies above its last line. */
  get volume() { return "reading" in this.vessel ? this.full - (this.vessel as Burette).reading : this.vessel.volume; }

  /** The furthest it can be tipped without pouring, in radians. */
  get steepest() { return this.vessel instanceof OpenVessel ? pourAngle(this.vessel) : 0; }

  /** Glides to a share of what it can be filled to, from 0 to 1. */
  fill(share: number) {
    // It may have dripped since the last time.
    this.share.jump(this.volume / this.full);
    this.share.goal = share;
    this.wake();
  }

  /** Tips it, in radians, and lifts it off the bench. */
  tip(radians: number) {
    this.tilt.goal = radians;
    this.wake();
  }

  /** Opens its tap or squeezes it, from 0 to 1. */
  set open(share: number) {
    if ("open" in this.vessel) (this.vessel as Dropper).open = share;
    this.wake();
  }

  /** Puts its stopper or its lid on. */
  set closed(on: boolean) {
    this.vessel.closed = on;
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
    const { vessel, middle, pour } = this, filling = this.share.step(seconds), turning = this.tilt.step(seconds);
    if (filling) this.level();
    pour?.update(seconds);
    if (this.view.y === undefined) this.shot.y.goal = vessel.level;
    vessel.rotation.z = this.tilt.value;
    vessel.position.copy(middle).applyAxisAngle(Z, this.tilt.value).negate().add(middle);
    vessel.position.y += Math.sin(this.tilt.value) * 0.03;
    return filling || turning || (!!pour && (vessel.outflow > 0 || pour.inFlight > 0));
  }

  override frame(width: number, height: number) {
    const { y, height: tall, yaw, pitch } = this.shot;
    super.frame(width, height);
    this.wall?.behind(y.value, tall.value, yaw.value, pitch.value);
  }

  /** Brings the liquid to the height for `share`. */
  private level() {
    const volume = this.full * this.share.value;
    if ("reading" in this.vessel) (this.vessel as Burette).reading = this.full - volume;
    else this.vessel.volume = volume;
  }
}
