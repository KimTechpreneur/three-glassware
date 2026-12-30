import { Vector3 } from "three";
import { Vessel, type Jet } from "./vessel.ts";
import type { Profile } from "./volume.ts";
import { GRAVITY } from "./water.ts";

/** Glass round the opening of a tip, in metres. Drops wet it, so they hang from its outside. */
const GLASS = 0.001;

/** Keeps a setting from 0 to 1. What is not a number counts as 0. */
export const share = (value: number) => (value > 0 ? Math.min(1, value) : 0);

/** A vessel that empties through its tip, which is also its origin. */
export abstract class TipVessel extends Vessel {
  private readonly fastest: number;
  private opened = 0;

  /** `fastest` is the flow when full and fully open, in cm³ per second. */
  constructor(inside: Profile, fastest: number) {
    super(inside);
    this.fastest = fastest;
  }

  override copy(source: this, recursive = true) {
    super.copy(source, recursive);
    this.open = source.open;
    return this;
  }

  /** How far it is open, from 0 closed to 1. */
  get open() { return this.opened; }
  set open(value: number) { this.opened = share(value); }

  // Torricelli's law: the flow goes with the root of the height above the tip.
  get outflow() {
    const { up, unit, y } = this.stance(), top = this.inside[this.inside.length - 1][1];
    if (this.closed || !this.volume || up <= 0 || !unit) return 0;
    return this.opened * this.fastest * Math.sqrt(Math.max(0, (this.level - y) / unit / top));
  }

  get outlet() { return this.getWorldPosition(new Vector3()); }

  override aim(jet: Jet) {
    const { unit, y } = this.stance(), e = this.matrixWorld.elements, bore = this.inside[0][0];
    // No faster than a fall from the surface, so a tip too narrow for its flow gives a wider stream.
    const speed = Math.min((this.outflow * 1e-6) / (Math.PI * bore * bore), Math.sqrt((2 * GRAVITY * Math.max(0, this.level - y)) / (unit || 1)));
    jet.lip.setFromMatrixPosition(this.matrixWorld);
    jet.crest.copy(jet.lip);
    jet.velocity.set(-e[4], -e[5], -e[6]).multiplyScalar(speed);
    jet.flat = 1;
    jet.tip = bore + GLASS;
    jet.clings = this.volume > 0;
  }
}
