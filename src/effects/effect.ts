import { Mesh, Sphere, Vector3, type BufferGeometry, type Material } from "three";
import type { Vessel } from "../vessel.ts";
import { Inside } from "./inside.ts";

/** Every effect moves in steps of this many seconds, so a slow screen shows the same thing as a fast one. */
const STEP = 1 / 120;

const prefersCalm = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Numbers from 0 to 1 that come in the same order for the same seed. */
export function seeded(seed: number) {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** Something that moves by itself. Call `update` every frame. */
export abstract class Effect extends Mesh<BufferGeometry, Material> {
  /** Slow and without flicker. Starts on for people who ask their device for less motion. */
  calm = prefersCalm();
  private late = 0;

  /** Moves the effect on by `seconds`. */
  update(seconds: number) {
    // A page that was hidden should not catch up all at once.
    this.late += (seconds > 0 ? Math.min(seconds, 0.1) : 0) * (this.calm ? 0.35 : 1);
    for (; this.late > STEP - 1e-9; this.late -= STEP) this.step(STEP);
    this.show(Math.max(0, this.late));
  }

  // Effects must not get in the way of picking up glassware.
  override raycast() {}

  override dispose() {
    this.dispatchEvent({ type: "dispose" });
    this.geometry.dispose();
    this.material.dispose();
  }

  protected abstract step(seconds: number): void;
  /** Writes what the shader needs, `late` seconds after the last step. */
  protected abstract show(late: number): void;
}

/** Something that happens in a vessel. It can be added anywhere in the scene. */
export abstract class VesselEffect extends Effect {
  readonly vessel: Vessel;
  protected readonly inside: Inside;

  constructor(vessel: Vessel, geometry: BufferGeometry, material: Material) {
    super(geometry, material);
    this.vessel = vessel;
    this.inside = new Inside(vessel);
    const { floor, brim, widest } = this.inside;
    geometry.boundingSphere = new Sphere(new Vector3(0, (floor + brim) / 2, 0), Math.hypot((brim - floor) / 2, widest) * 1.2);
  }

  override update(seconds: number) {
    this.inside.look();
    super.update(seconds);
  }

  // It is drawn in the vessel's own space, wherever it sits in the scene.
  override updateMatrixWorld() {
    this.vessel.updateWorldMatrix(true, false);
    this.matrixWorld.copy(this.vessel.matrixWorld);
    for (const child of this.children) child.updateMatrixWorld(true);
  }
}
