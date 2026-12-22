import { Vector3 } from "three";
import type { Stream } from "./stream.ts";
import type { Vessel } from "./vessel.ts";
import { GRAVITY } from "./water.ts";

const CROWN = 7;
const MOST = 3 * (CROWN + 1);
/** Radius of a bead, in metres. */
const SIZE = 0.0005;
/** A crown never stands higher than this, in metres. */
const HIGHEST = 0.012;
const at = new Vector3();

/** Beads that a drop throws up: a crown round the place where it lands, and one that rebounds from the middle. */
export class Splash {
  private readonly beads = Array.from({ length: MOST }, () => ({ from: new Vector3(), velocity: new Vector3(), age: 0, size: 0, life: 0, within: true }));
  private next = 0;

  /** Throws a crown up where liquid of this speed in m/s lands, inside `vessel` or on the ground. `unit` is the world size of a metre. */
  burst(from: Vector3, landing: number, unit: number, vessel?: Vessel) {
    const room = vessel ? Math.max(0, vessel.brim - from.y) / unit : Infinity;
    const rise = Math.min(landing ** 2 / (20 * GRAVITY), HIGHEST, 0.8 * room);
    for (let i = 0; i <= CROWN; i++) {
      const bead = this.beads[this.next], middle = i === CROWN, turn = this.next * 2.4, share = middle ? 1 : 0.45 + 0.4 * ((this.next * 0.618) % 1);
      const speed = Math.sqrt(2 * GRAVITY * rise * share), out = middle ? 0 : speed * 0.35;
      this.next = (this.next + 1) % MOST;
      bead.from.copy(from);
      bead.velocity.set(Math.cos(turn) * out, speed, Math.sin(turn) * out).multiplyScalar(unit);
      // The rebound follows once the crown has opened.
      bead.age = middle ? -0.03 : 0;
      bead.size = middle ? SIZE * 2 : SIZE;
      bead.life = (2 * speed) / GRAVITY;
      bead.within = !!vessel;
    }
  }

  /** Moves the beads on by `seconds` and draws them. */
  draw(stream: Stream, target: Vessel, seconds: number, unit: number) {
    for (const bead of this.beads) {
      bead.age += seconds;
      if (bead.age <= 0 || bead.age >= bead.life) continue;
      at.copy(bead.from).addScaledVector(bead.velocity, bead.age);
      at.y -= (GRAVITY * unit * bead.age ** 2) / 2;
      target.hug(at, bead.within, bead.size);
      stream.bead(at, bead.size);
    }
  }
}
