import { Box3, Group, Mesh, Shape, Vector2, Vector3, type Object3D } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { remembered } from "../item.ts";
import { fused, solid } from "../shapes.ts";
import { area, Gear, meet } from "./gear.ts";
import { bar, CORK, cut, IRON, screw, slab, STEEL } from "./parts.ts";

/** Plate of 210 by 130 mm and rod of 750 by 12 mm. The rod stands behind what is held, and a little to the right, so that the arm passes it. */
const PLATE = 0.008;
const SURFACE = { width: 0.13, deep: 0.21, z: -0.045 };
const ROD = { x: 0.018, z: -0.125, radius: 0.006, height: 0.75 };
/** Where the highest clamp still has the rod through all of its boss head. */
const HIGHEST = ROD.height - 0.02;
/** A clamp's shaft, 150 by 12 mm. */
const SHAFT = { radius: 0.006, length: 0.15 };
/** The jaws meet at this radius, in tenths of a millimetre, and close no further. */
const CLOSED = 12;
/** Metres from what is held to the pin that the jaws turn on. */
const PIN = 0.011;

/** A bow round the right side of something, from turn `back` behind it to `front`, with a tab of `tab` metres back to the pin. */
function bow(radius: number, thick: number, back: number, front: number, tab = 0) {
  const shape = new Shape(), quarter = Math.PI / 2;
  shape.absarc(0, 0, radius, quarter - front, quarter - back, false);
  if (tab) shape.lineTo(0.0008, radius + tab).lineTo(0.0052, radius + tab);
  shape.absarc(0, 0, radius + thick, quarter - (tab ? Math.asin(0.0052 / (radius + thick)) : back), quarter - front, true);
  return shape;
}

const mirrored = (shape: Shape) => new Shape(shape.getPoints(24).map(({ x, y }) => new Vector2(-x, y)));

/** Two equal parts, left and right, halfway up at height zero. */
function pair(shape: Shape, tall: number, material: Mesh["material"]) {
  const both = [shape, mirrored(shape)].map((side) => cut(side, tall, material as typeof STEEL));
  for (const part of both) part.position.y = -tall / 2;
  return fused(...both);
}

/** Jaws, shaft and boss head for something of this radius, in tenths of a millimetre. */
const clamp = remembered((tenths: number) => {
  const radius = tenths / 1e4, pin = -radius - PIN;
  const shaft = bar(SHAFT.radius, pin - SHAFT.length, pin - 0.003), bolt = bar(0.0024, -0.009, 0.007), wing = screw(), side = screw(), top = screw();
  shaft.rotation.x = bolt.rotation.z = Math.PI / 2;
  wing.rotation.z = side.rotation.z = -Math.PI / 2;
  bolt.position.z = pin;
  wing.position.set(0.0045, 0, pin);
  wing.scale.setScalar(0.75);
  side.position.set(ROD.x + 0.01, 0, ROD.z);
  top.position.set(0, 0.01, ROD.z);
  const head = new Mesh(new RoundedBoxGeometry(0.042, 0.026, 0.026, 3, 0.004), IRON);
  head.position.set(ROD.x / 2, 0, ROD.z);
  return new Group().add(
    fused(shaft, bolt, wing, side, top), head,
    pair(bow(radius + 0.0021, 0.0022, Math.asin(0.0008 / radius), 2.35, PIN + 0.003), 0.013, STEEL),
    pair(bow(radius + 0.0001, 0.0022, 0.3, 2.25), 0.017, CORK),
  );
});

/** A clamp from a `Stand`. Slide it with `position.y`, and what it holds comes along. */
export class Clamp extends Gear {
  private radius = 0.01;

  /** Closes round an item, `grip` metres above the item's origin. */
  hold(item: Object3D, grip: number) {
    this.add(item);
    item.position.set(0, -grip, 0);
    const [free = 1 - this.radius] = meet(item, new Vector3(0, grip, 1), new Vector3(0, grip, 0));
    this.fit(1 - free);
  }

  override copy(source: this, recursive = true) {
    this.fit(source.radius);
    return super.copy(source, recursive);
  }

  private fit(radius: number) {
    this.radius = radius;
    this.strip();
    this.build(clamp(Math.max(CLOSED, Math.ceil(radius * 1e4))).clone());
  }
}

/** Most of the way up an item, where a neck or a tube is held. */
function neckOf(item: Object3D) {
  item.updateWorldMatrix(true, true);
  const { min, max } = new Box3().setFromObject(item);
  return item.worldToLocal(max.setY(min.y + 0.85 * (max.y - min.y))).y;
}

const stand = remembered(() => {
  const plate = cut(slab(SURFACE.width, SURFACE.deep, 0.012), PLATE, IRON, 0.0015), rod = bar(ROD.radius, PLATE - 0.003, ROD.height);
  const nut = solid([[0.005, PLATE - 0.001], [0.0115, PLATE - 0.001], [0.0115, PLATE + 0.006, 0.002], [0.005, PLATE + 0.006]], STEEL);
  // Between the rod and what is held, so that neither looks out of place.
  plate.position.set(ROD.x / 2, 0, SURFACE.z);
  for (const part of [rod, nut]) part.position.set(ROD.x, 0, ROD.z);
  return new Group().add(plate, fused(rod, nut));
});

/** A stand with a rod. Its origin is on the bench, right under what its clamps hold. */
export class Stand extends Gear {
  /** Height of the plate, for something that stands on it. */
  override readonly top = PLATE;
  override readonly surface = area(SURFACE.width, SURFACE.deep, ROD.x / 2, SURFACE.z);

  constructor() {
    super();
    this.build(stand().clone());
  }

  /**
   * Holds an item with its origin at `height`, and returns the clamp. It closes near the top of the item, or as high as the rod goes.
   * `grip` picks another place, in metres above the item's origin.
   */
  hold(item: Object3D, height: number, grip = Math.min(neckOf(item), HIGHEST - height)) {
    const clamp = new Clamp();
    this.add(clamp);
    clamp.hold(item, grip);
    clamp.position.y = height + grip;
    return clamp;
  }

  override dispose() {
    super.dispose();
    for (const child of this.children) if (child instanceof Clamp) child.dispose();
  }
}
