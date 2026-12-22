import { Vector3 } from "three";
import { Vessel } from "./vessel.ts";
import { brimful, type Profile } from "./volume.ts";

/** Fastest pour, in cm³ per second. */
const GUSH = 40;

/** A vessel that pours over its rim when it is tipped far enough for what it holds. */
export abstract class OpenVessel extends Vessel {
  private readonly rim: Profile[number];

  /** `rim` is the outer edge of the glass, where the stream lets go. */
  constructor(inside: Profile, ink: number, rim: Profile[number]) {
    super(inside, ink);
    this.rim = rim;
  }

  get outflow() {
    const spare = this.volume - brimful(this.inside, this.stance().up);
    return Math.min(GUSH, Math.max(0, spare * 4));
  }

  /** The lowest point of the rim. */
  get outlet() {
    this.updateWorldMatrix(true, false);
    const e = this.matrixWorld.elements, angle = Math.atan2(-e[9], -e[1]), [radius, height] = this.rim;
    const reach = radius + this.spout(angle);
    return this.localToWorld(new Vector3(reach * Math.cos(angle), height, reach * Math.sin(angle)));
  }

  /** How far the rim is pulled out in a direction, for vessels with a pouring lip. */
  protected spout(_angle: number) { return 0; }
}
