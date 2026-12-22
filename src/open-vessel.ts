import { Vector3 } from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { GLASS } from "./materials.ts";
import { seeThroughMesh, turned } from "./shapes.ts";
import { Vessel } from "./vessel.ts";
import { brimful, type Profile } from "./volume.ts";

/** Fastest pour, in cm³ per second. */
const GUSH = 40;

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
    const spare = this.volume - brimful(this.inside, this.stance().up);
    return Math.min(GUSH, Math.max(0, spare * 4));
  }

  /** The lowest point of the rim. */
  get outlet() {
    this.updateWorldMatrix(true, false);
    const e = this.matrixWorld.elements, angle = Math.atan2(-e[9], -e[1]), [radius, height] = this.rim;
    const reach = radius + this.reach(angle);
    return this.localToWorld(new Vector3(reach * Math.cos(angle), height, reach * Math.sin(angle)));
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
