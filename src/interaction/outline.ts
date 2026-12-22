import { Mesh, Vector2, Vector3 } from "three";
import { GLASS } from "../materials.ts";
import type { Vessel } from "../vessel.ts";

const SLICE = 0.004;

/** `widest` is the largest radius at or above each slice, from the bottom up. `parts` is how many were in sight. */
interface Shape { parts: number; bottom: number; top: number; mouth: number; radii: number[]; widest: number[] }

const shapes = new WeakMap<Vessel, Shape>();

function countParts(vessel: Vessel) {
  let parts = 0;
  vessel.traverseVisible(() => { parts++; });
  return parts;
}

function measure(vessel: Vessel): Shape {
  vessel.updateWorldMatrix(true, true);
  const toVessel = vessel.matrixWorld.clone().invert(), corners: Vector2[] = [], glass: Vector2[] = [], at = new Vector3();
  vessel.traverseVisible((part) => {
    if (!(part instanceof Mesh)) return;
    const { index, attributes: { position } } = part.geometry, place = toVessel.clone().multiply(part.matrixWorld);
    for (let i = 0; i < (index ?? position).count; i++) {
      at.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(place);
      const corner = new Vector2(Math.hypot(at.x, at.z), at.y);
      corners.push(corner);
      if (part.material === GLASS.front) glass.push(corner);
    }
  });
  const bottom = corners.reduce((low, { y }) => Math.min(low, y), Infinity), top = corners.reduce((high, { y }) => Math.max(high, y), 0);
  const radii: number[] = new Array(Math.floor((top - bottom) / SLICE) + 1).fill(0);
  corners.forEach((from, i) => {
    // Straight walls have corners only at their ends, so walk along each edge.
    const to = corners[i % 3 === 2 ? i - 2 : i + 1], steps = Math.ceil(Math.abs(to.y - from.y) / SLICE) || 1;
    for (let step = 0; step <= steps; step++) {
      const { x, y } = at.set(from.x + ((to.x - from.x) * step) / steps, from.y + ((to.y - from.y) * step) / steps, 0);
      const slice = Math.floor((y - bottom) / SLICE);
      radii[slice] = Math.max(radii[slice], x);
    }
  });
  const widest = radii.slice();
  for (let i = widest.length - 2; i >= 0; i--) widest[i] = Math.max(widest[i], widest[i + 1]);
  const mouth = glass.reduce((least, { x, y }) => (y > top - 0.006 ? Math.min(least, x) : least), Infinity);
  return { parts: countParts(vessel), bottom, top, mouth, radii, widest };
}

/** The outside of an upright vessel at its present scale. Heights are above its origin. */
export class Outline {
  readonly unit: number;
  private readonly shape: Shape;

  constructor(vessel: Vessel) {
    this.unit = vessel.getWorldScale(new Vector3()).y;
    // A stopper or lid that comes off changes the shape.
    if (shapes.get(vessel)?.parts !== countParts(vessel)) shapes.set(vessel, measure(vessel));
    this.shape = shapes.get(vessel)!;
  }

  get bottom() { return this.shape.bottom * this.unit; }
  get top() { return this.shape.top * this.unit; }
  /** The largest radius anywhere. */
  get width() { return this.shape.widest[0] * this.unit; }
  /** Radius of the opening at the top, or 0 when it is closed. */
  get mouth() { return this.shape.mouth * this.unit; }

  /** The largest radius at or above a height. */
  above(height: number) {
    return (this.shape.widest[Math.max(0, this.slice(height))] ?? 0) * this.unit;
  }

  /** The height that something `radius` from the axis has to clear. */
  topAt(radius: number) {
    return (this.shape.bottom + this.shape.widest.filter((widest) => widest * this.unit > radius).length * SLICE) * this.unit;
  }

  /** Middle height and radius of every slice. */
  get slices() {
    return this.shape.radii.map((radius, i) => ({ height: (this.shape.bottom + (i + 0.5) * SLICE) * this.unit, radius: radius * this.unit }));
  }

  /** How far apart the axes of two vessels must be when this one stands `rise` higher than the other. */
  spacing(other: Outline, rise: number) {
    const from = Math.max(other.bottom, this.bottom + rise), to = Math.min(other.top, this.top + rise);
    let most = 0;
    for (let height = from; height < to; height += (SLICE / 2) * Math.min(this.unit, other.unit)) {
      most = Math.max(most, this.radius(height - rise) + other.radius(height));
    }
    return most;
  }

  private radius(height: number) { return (this.shape.radii[this.slice(height)] ?? 0) * this.unit; }
  private slice(height: number) { return Math.floor((height / this.unit - this.shape.bottom) / SLICE); }
}
