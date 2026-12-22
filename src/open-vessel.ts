import { Vector3 } from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { GLASS } from "./materials.ts";
import { seeThroughMesh, turned } from "./shapes.ts";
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

/** A pouring lip along -x: how far it sticks out, how far below the rim it starts, and half its width in radians. */
export interface Lip { length: number; depth: number; halfWidth: number }

/**
 * A round vessel that pours over its rim when it is tipped far enough for what it holds.
 * Give it your own outlines in metres: `inside` goes from the floor to the brim, `wall` goes round the glass.
 */
export class OpenVessel extends Vessel {
  private readonly wall: Profile;
  private readonly lip?: Lip;
  private readonly rim: Profile[number];

  constructor(inside: Profile, wall: Profile, lip?: Lip) {
    super(inside);
    this.wall = wall;
    this.rim = wall.reduce((highest, point) => (point[1] > highest[1] ? point : highest));
    this.lip = lip;
    this.build(this.blow());
  }

  get outflow() {
    const head = this.head, [radius] = this.mouth;
    if (!this.volume || head <= 0 || (head < FILM && this.kept > 0)) return 0;
    const deep = Math.max(head, FILM), dip = Math.min(radius, deep / sine(this.stance().up)), width = 2 * Math.sqrt(dip * (2 * radius - dip));
    return Math.min(WEIR * width * deep ** 1.5, GLUG * Math.PI * radius ** 2 * Math.sqrt(2 * GRAVITY * radius)) * 1e6;
  }

  /** The lowest point of the rim. */
  get outlet() { return this.lipAt(new Vector3()); }

  // The flow goes with the square of what stands above the rim, and this is the exact sum of that over the time.
  override drain(seconds: number) {
    const leaving = this.outflow * seconds, spare = this.volume - this.kept, drained = leaving && (spare * leaving) / (spare + leaving);
    this.volume -= drained;
    return drained;
  }

  override aim(jet: Jet) {
    const { up, unit } = this.stance(), e = this.matrixWorld.elements, speed = Math.sqrt((GRAVITY * Math.max(0, this.head)) / 2);
    this.lipAt(jet.lip);
    this.lowest(jet.crest, this.mouth);
    // Level over the rim at the speed of a full weir, or straight out of a mouth that points down, and faster for each step down the lip.
    jet.velocity.set(e[4], Math.min(0, e[5]), e[6]).multiplyScalar(speed);
    if (unit) jet.velocity.y -= Math.sqrt(2 * GRAVITY * Math.max(0, (jet.crest.y - jet.lip.y) / unit)) * unit;
    jet.flat = up > 0 ? 2.5 : 1;
    jet.tip = LIP_TIP;
    jet.clings = this.head > 0;
  }

  override overflow(jet: Jet) {
    super.overflow(jet);
    this.lipAt(jet.lip);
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

  /** World position of the lowest point of the rim, lip and all. */
  private lipAt(target: Vector3) {
    const angle = this.downhill(), [radius, height] = this.rim, out = radius + this.reach(angle);
    return target.set(out * Math.cos(angle), height, out * Math.sin(angle)).applyMatrix4(this.matrixWorld);
  }

  /** How far the lip pulls the rim out in a direction. */
  private reach(angle: number) {
    if (!this.lip) return 0;
    const off = Math.PI - Math.abs(angle);
    return off < this.lip.halfWidth ? this.lip.length * Math.cos((off / this.lip.halfWidth) * (Math.PI / 2)) ** 2 : 0;
  }

  private blow() {
    const round = turned(this.wall, 72);
    if (!this.lip) return seeThroughMesh(round, GLASS);
    // Without these, the two ends of the turned shape join into one smooth surface.
    round.deleteAttribute("uv").deleteAttribute("normal");
    const shape = mergeVertices(round), points = shape.getAttribute("position"), p = new Vector3();
    const start = this.rim[1] - this.lip.depth;
    for (let i = 0; i < points.count; i++) {
      p.fromBufferAttribute(points, i);
      const flare = Math.max(0, (p.y - start) / this.lip.depth);
      points.setX(i, p.x - this.reach(Math.atan2(p.z, p.x)) * flare ** 2);
    }
    shape.computeVertexNormals();
    return seeThroughMesh(shape, GLASS);
  }
}
