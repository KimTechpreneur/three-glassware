import { Vector3 } from "three";
import { gather, pull, type Lip } from "./lip.ts";
import { GLASS } from "./materials.ts";
import { glass, reshaped, seeThroughMesh } from "./shapes.ts";
import { Vessel, type Jet } from "./vessel.ts";
import { brimful, sine, type Profile } from "./volume.ts";
import { GRAVITY } from "./water.ts";

/** Surface tension holds back this head of liquid at the rim, in metres. */
const FILM = 0.0003;
/** Radius of the wet end of a lip or rim that a drop hangs from, in metres. */
const LIP_TIP = 0.0025;
/** Weir flow through the low end of a round rim: a discharge factor of 0.6, and π/8 for a rim that curves up from its lowest point. */
const WEIR = 0.6 * (Math.PI / 8) * Math.sqrt(2 * GRAVITY);
/** Air that comes in through a full mouth rises at this share of √(gd), and liquid can leave no faster. */
const GLUG = 0.35;

export type { Lip };

/** The highest point of the glass. */
const rimOf = (wall: Profile) => wall.reduce((highest, point) => (point[1] > highest[1] ? point : highest));

/**
 * A round vessel that pours over its rim when it is tipped far enough for what it holds.
 * Give it your own outlines in metres: `inside` goes from the floor to the brim, `wall` goes round the glass.
 */
export class OpenVessel extends Vessel {
  private readonly wall: Profile;
  private readonly lip?: Lip;
  private readonly rim: Profile[number];

  constructor(inside: Profile, wall: Profile, lip?: Lip) {
    super(inside, lip, rimOf(wall)[1]);
    this.wall = wall;
    this.rim = rimOf(wall);
    this.lip = lip;
    this.build(this.blow());
  }

  get outflow() {
    const head = this.head, [radius] = this.mouth;
    if (this.closed || !this.volume || head <= 0 || (head < FILM && this.kept > 0)) return 0;
    const deep = Math.max(head, FILM), dip = Math.min(radius, deep / sine(this.stance().up)), width = 2 * Math.sqrt(dip * (2 * radius - dip));
    return Math.min(WEIR * width * deep ** 1.5, GLUG * Math.PI * radius ** 2 * Math.sqrt(2 * GRAVITY * radius)) * 1e6;
  }

  /** The lowest point of the rim. */
  get outlet() { return this.lowest(new Vector3(), this.rim); }

  // The flow goes with the square of what stands above the rim, and this is the exact sum of that over the time.
  override drain(seconds: number) {
    const leaving = this.outflow * seconds, spare = this.volume - this.kept, drained = leaving && (spare * leaving) / (spare + leaving);
    this.volume -= drained;
    return drained;
  }

  override aim(jet: Jet) {
    const { up, unit } = this.stance(), e = this.matrixWorld.elements, head = Math.max(0, this.head), speed = Math.sqrt((GRAVITY * head) / 2);
    this.lowest(jet.lip, this.rim);
    // Level over the rim at the speed of a full weir, or straight out of a mouth that points down, and faster for each step down the lip.
    jet.velocity.set(e[4], Math.min(0, e[5]), e[6]).multiplyScalar(speed);
    if (unit) jet.velocity.y -= Math.sqrt(2 * GRAVITY * Math.max(0, (this.brim - jet.lip.y) / unit)) * unit;
    jet.flat = up > 0 ? 2.5 : 1;
    jet.tip = LIP_TIP;
    jet.clings = head > 0;
    jet.head = head;
    this.wet(jet.wet, head / sine(up));
  }

  override overflow(jet: Jet) {
    super.overflow(jet);
    this.lowest(jet.lip, this.rim);
  }

  /** Tips it over its lip to `angle` radians, with the outlet held at the world point `at`. */
  tip(angle: number, at: Vector3) {
    this.rotation.z = angle;
    const from = this.outlet, to = at.clone();
    if (this.parent) {
      this.parent.worldToLocal(from);
      this.parent.worldToLocal(to);
    }
    this.position.add(to.sub(from));
  }

  // Built in items ignore these arguments, and a custom vessel needs them.
  override clone(recursive = true) {
    return new (this.constructor as new (...outlines: unknown[]) => this)(this.inside, this.wall, this.lip).copy(this, recursive);
  }

  /** How far the surface stands above the lowest point of the mouth, in metres. */
  private get head() { return (this.level - this.brim) / (this.stance().unit || 1); }

  /** What stays in at this tilt, in cm³. A trace is a rounding error. */
  private get kept() {
    const cm3 = brimful(this.inside, this.stance().up);
    return cm3 > 1e-9 ? cm3 : 0;
  }

  /** World position of a point on a hoop round the axis, lip and all. */
  private around(target: Vector3, [radius, height]: Profile[number], angle: number) {
    const { lip, rim } = this;
    target.set(radius * Math.cos(angle), height, radius * Math.sin(angle));
    if (lip) target.x -= pull(lip, rim[1], target);
    return target.applyMatrix4(this.matrixWorld);
  }

  protected override lowest(target: Vector3, hoop: Profile[number]) { return this.around(target, hoop, this.downhill()); }

  /** Fills in the outline of the part of the mouth that is up to `dip` metres from its lowest point. */
  private wet(outline: Vector3[], dip: number) {
    const { mouth } = this, foot = this.downhill(), most = Math.acos(Math.max(-1, 1 - dip / mouth[0])), half = outline.length / 2;
    outline.forEach((point, i) => {
      const share = 1 - (2 * i) / half;
      // Points are close together at the foot, where a lip bends most. Those of the other half go back along the surface.
      if (i <= half) this.around(point, mouth, foot - most * share * Math.abs(share));
      else point.lerpVectors(outline[0], outline[half], (1 - Math.cos((Math.PI * i) / half)) / 2);
    });
  }

  private blow() {
    const { lip, rim, wall } = this;
    if (!lip) return glass(wall);
    return seeThroughMesh(reshaped(wall, (point) => {
      gather(point);
      point.x -= pull(lip, rim[1], point);
    }, lip), GLASS);
  }
}
