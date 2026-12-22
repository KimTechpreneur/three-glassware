import { Group, Mesh, SphereGeometry, Vector3 } from "three";
import { Liquid } from "./materials.ts";
import { turned } from "./shapes.ts";
import { Stream } from "./stream.ts";
import type { Vessel } from "./vessel.ts";

/** Volume of one drop, in cm³, and its radius in metres. */
const DROP = 0.05;
const DROP_RADIUS = 0.0022;
/** Below this flow, in cm³ per second, liquid leaves in single drops. */
const DRIPPING = 0.4;
const GRAVITY = 9.81;
const NO_SPEED = new Vector3();

/** A drop on its way down with the volume it carries, or a bead of splash that carries nothing. */
interface Falling { bead: Mesh; speed: Vector3; volume: number }

/**
 * Carries liquid from one vessel to another, as a stream or as drops.
 * Add it anywhere in the scene, keep the outlet over the other vessel, and call `update` every frame.
 */
export class Pour extends Group {
  readonly from: Vessel;
  readonly to: Vessel;
  private readonly liquid = new Liquid();
  private readonly stream = new Stream(this.liquid.faces.front);
  private readonly dropShape = turned([[0, -1], [0.62, -0.78], [0.98, -0.2], [0.9, 0.3], [0.5, 0.9], [0.16, 1.5], [0, 1.9]], 18);
  private readonly splashShape = new SphereGeometry(0.26, 8, 6);
  /** The drop that is still growing at the outlet, and its volume so far. */
  private readonly hanging = new Mesh(this.dropShape, this.liquid.faces.front);
  private gathered = 0;
  private falling: Falling[] = [];
  private ripple = { age: 1, strength: 0 };

  constructor(from: Vessel, to: Vessel) {
    super();
    this.from = from;
    this.to = to;
    this.stream.visible = this.hanging.visible = false;
    this.add(this.stream, this.hanging);
  }

  // Drops and stream are placed in world space, so the parents must not move them.
  override updateMatrixWorld() {
    this.matrixWorld.identity();
    for (const child of this.children) child.updateMatrixWorld(true);
  }

  /** Moves everything on by `seconds`. */
  update(seconds: number) {
    // A page that was hidden should not empty the vessel in one step.
    const dt = Math.min(Math.max(seconds, 0), 0.1) || 0, flow = this.from.outflow, unit = this.from.getWorldScale(new Vector3()).y;
    if (flow > 0) this.liquid.color.copy(this.from.color);
    this.stream.visible = flow >= DRIPPING;
    this.hanging.visible = flow > 0 && !this.stream.visible;
    if (this.stream.visible) this.run(flow, dt, unit);
    else this.drip(flow, dt, unit);
    this.fall(dt, unit);
    this.ripple.age += dt;
    if (this.ripple.age < 1) this.to.ripple(this.ripple.age * 0.09, this.ripple.strength * Math.exp(-this.ripple.age * 5));
  }

  override dispose() {
    this.dispatchEvent({ type: "dispose" });
    this.stream.geometry.dispose();
    this.dropShape.dispose();
    this.splashShape.dispose();
    this.liquid.faces.front.dispose();
  }

  private run(flow: number, dt: number, unit: number) {
    this.transfer(Math.min(this.from.volume, flow * dt));
    const { x, z } = this.to.getWorldPosition(new Vector3());
    this.stream.aim(this.from.outlet, new Vector3(x, this.to.level, z), (0.0006 + 0.00032 * Math.sqrt(flow)) * unit);
    if (this.ripple.age > 0.24) this.ripple = { age: 0, strength: 0.8 };
  }

  private transfer(volume: number) {
    this.from.volume -= volume;
    this.to.receive(volume, this.from.color);
  }

  private drip(flow: number, dt: number, unit: number) {
    this.gathered += flow * dt;
    const outlet = this.from.outlet;
    if (this.gathered >= DROP) {
      const volume = Math.min(DROP, this.from.volume);
      this.gathered -= DROP;
      this.from.volume -= volume;
      this.release(new Mesh(this.dropShape, this.liquid.faces.front), outlet, NO_SPEED, volume, DROP_RADIUS * unit);
    }
    this.hanging.position.copy(outlet);
    this.hanging.scale.setScalar(DROP_RADIUS * unit * Math.cbrt(this.gathered / DROP));
  }

  private release(bead: Mesh, at: Vector3, speed: Vector3, volume: number, size: number) {
    bead.position.copy(at);
    bead.scale.setScalar(size);
    this.add(bead);
    this.falling.push({ bead, speed: speed.clone(), volume });
  }

  private fall(dt: number, unit: number) {
    const surface = this.to.level, landed: Falling[] = [];
    for (const drop of this.falling) {
      drop.speed.y -= GRAVITY * unit * dt;
      drop.bead.position.addScaledVector(drop.speed, dt);
      if (drop.bead.position.y <= surface) landed.push(drop);
    }
    this.falling = this.falling.filter((drop) => !landed.includes(drop));
    for (const { bead, volume } of landed) {
      this.remove(bead);
      if (volume) this.land(bead.position.setY(surface), volume, unit);
    }
  }

  private land(at: Vector3, volume: number, unit: number) {
    this.to.receive(volume, this.liquid.color);
    this.ripple = { age: 0, strength: 1 };
    for (let i = 0; i < 4; i++) {
      const angle = i * 1.6 + Math.random(), speed = new Vector3(Math.cos(angle) * 0.04, 0.35 + Math.random() * 0.12, Math.sin(angle) * 0.04);
      this.release(new Mesh(this.splashShape, this.liquid.faces.front), at, speed.multiplyScalar(unit), 0, DROP_RADIUS * unit);
    }
  }
}
