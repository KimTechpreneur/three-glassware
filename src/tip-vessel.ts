import { Vector3 } from "three";
import { Vessel } from "./vessel.ts";
import type { Profile } from "./volume.ts";

/** A vessel that empties through its tip, which is also its origin. */
export abstract class TipVessel extends Vessel {
  private readonly fastest: number;
  private opened = 0;

  /** `fastest` is the flow when fully open, in cm³ per second. */
  constructor(inside: Profile, ink: number, fastest: number) {
    super(inside, ink);
    this.fastest = fastest;
  }

  override copy(source: this, recursive = true) {
    super.copy(source, recursive);
    this.open = source.open;
    return this;
  }

  /** How far it is open, from 0 closed to 1. */
  get open() { return this.opened; }
  set open(share: number) { this.opened = Math.min(1, Math.max(0, share)); }

  get outflow() { return this.volume > 0 && this.stance().up > 0 ? this.opened * this.fastest : 0; }

  get outlet() { return this.getWorldPosition(new Vector3()); }
}
