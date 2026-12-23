import { MathUtils, Matrix4, Vector3, type Box3, type Object3D } from "three";
import type { Gear } from "../gear/gear.ts";
import type { Outline } from "./outline.ts";

/** Gear up to this height, in metres, is climbed over. What is higher, like the rod of a stand, is gone round. */
const CLIMB = 0.25;
/** Gear that starts higher than this, such as a clamp, lets vessels pass below. */
const HANGS = 0.02;
/** A part that ends this close to the surface of its gear belongs to that surface. */
const FLUSH = 0.0015;
/** Touching by less than this, in metres, does not count. */
const SLACK = 1e-4;

/** A piece of gear with its place in the world, which stays as it is while a vessel is carried. */
interface Piece { gear: Gear; world: Matrix4; local: Matrix4; unit: number }
/** One part of it, as a box in the gear's own space, and the height it reaches in the world. */
interface Block { piece: Piece; box: Box3; top: number; post: boolean }

// Asking for the class would load all gear for people who do not use it.
const isGear = (part: Object3D): part is Gear => "surface" in part;

/** The innermost piece of gear that holds an item. */
export function holderOf(item: Object3D) {
  let up = item.parent;
  while (up && !isGear(up)) up = up.parent;
  return up as Gear | null;
}

/** The bench and the gear on it, for one vessel to stand on. */
export class Ground {
  private readonly blocks: Block[] = [];
  private readonly bench: number;

  /** Looks for gear in the scene that the vessel is in. */
  constructor(vessel: Object3D, bench: number) {
    this.bench = bench;
    let scene = vessel;
    while (scene.parent) scene = scene.parent;
    scene.updateMatrixWorld(true);
    scene.traverseVisible((part) => { if (isGear(part)) this.add(part); });
  }

  /** The lowest that the vessel's origin can be at a place, on the bench or on what it can climb there. */
  floor(outline: Outline, at: Vector3) { return this.under(outline, at).floor; }

  /** The gear whose surface carries it at a place, `undefined` on the bench, and `false` where it cannot stand. */
  carrier(outline: Outline, at: Vector3) {
    const { floor, block } = this.under(outline, at);
    if (this.blocks.some((other) => other.post && rise(other, outline, at) > floor)) return false;
    if (!block) return undefined;
    const spot = place(block.piece, outline, at);
    return !!spot && Math.abs(spot.y - floor) < SLACK && Math.hypot(spot.x - at.x, spot.z - at.z) < SLACK && block.piece.gear;
  }

  /** The nearest place where it stands well: on the surface of the gear below, or beside the gear. */
  settle(outline: Outline, at: Vector3) {
    if (this.carrier(outline, at) !== false) return at.clone();
    const rest = this.bench - outline.bottom, beside = at.clone().setY(rest);
    for (let round = 0, hit = this.hit(outline, beside); hit && round < 12; round++, hit = this.hit(outline, beside)) beside.addScaledVector(hit.side, hit.short);
    const below = new Set(this.blocks.filter((block) => rise(block, outline, at) > rest + SLACK).map(({ piece }) => piece));
    const spots = [...below].map((piece) => place(piece, outline, at)).filter((spot) => !!spot).concat(beside), far = (spot: Vector3) => Math.hypot(spot.x - at.x, spot.z - at.z);
    return spots.filter((spot) => this.carrier(outline, spot) !== false).sort((a, b) => far(a) - far(b))[0] ?? beside;
  }

  /** The way out of the gear that it is in at a place, and how far that is. */
  hit(outline: Outline, at: Vector3) {
    const block = this.blocks.find((other) => rise(other, outline, at) > at.y + SLACK);
    if (!block) return;
    const { side, apart } = edge(block, at);
    return { side, short: outline.below(block.top - at.y) - apart };
  }

  /** Where to head for on the way to `to`: there, or past the nearer side of a post that is in the way. */
  around(outline: Outline, from: Vector3, to: Vector3) {
    for (const { post, box, piece } of this.blocks) {
      if (!post) continue;
      const middle = box.getCenter(new Vector3()).applyMatrix4(piece.world).setY(0), start = from.clone().setY(0), way = to.clone().setY(0).sub(start);
      const room = outline.width + (Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) / 2) * piece.unit, along = middle.clone().sub(start).dot(way) / (way.lengthSq() || 1);
      const side = start.addScaledVector(way, along).sub(middle);
      if (along <= 0 || along >= 1 || side.length() >= room || Math.hypot(to.x - middle.x, to.z - middle.z) < room) continue;
      if (side.length() < SLACK) side.set(-way.z, 0, way.x);
      return middle.addScaledVector(side.normalize(), room * 1.1).setY(to.y);
    }
    return to;
  }

  /** How much too low something is that has its underside at `at` and is `radius` wide. */
  sunk(at: Vector3, radius: number) {
    return Math.max(0, ...this.blocks.map((block) => (!block.post && edge(block, at).apart < radius ? block.top - at.y : 0)));
  }

  private add(gear: Gear) {
    const world = gear.matrixWorld.clone(), local = world.clone().invert(), piece = { gear, world, local, unit: world.getMaxScaleOnAxis() };
    const boxes = gear.meshes.map(({ geometry, matrixWorld }) => {
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      return geometry.boundingBox!.clone().applyMatrix4(new Matrix4().multiplyMatrices(local, matrixWorld));
    });
    const height = (y: number) => new Vector3(0, y, 0).applyMatrix4(world).y;
    if (height(Math.min(...boxes.map(({ min }) => min.y))) > this.bench + HANGS * piece.unit) return;
    for (const box of boxes) {
      const top = height(Math.abs(box.max.y - gear.top!) < FLUSH ? gear.top! : box.max.y);
      this.blocks.push({ piece, box, top, post: top - this.bench > CLIMB * piece.unit });
    }
  }

  private under(outline: Outline, at: Vector3) {
    let floor = this.bench - outline.bottom, block: Block | undefined;
    for (const other of this.blocks) {
      const height = other.post ? -Infinity : rise(other, outline, at);
      if (height > floor + SLACK) [floor, block] = [height, other];
    }
    return { floor, block };
  }
}

/** The lowest that the origin can be at a place to clear one block. */
const rise = (block: Block, outline: Outline, at: Vector3) => block.top - outline.under(edge(block, at).apart + SLACK);

/** The nearest way out of a block, and how far outside of it a place is, or inside if that is negative. */
function edge({ piece: { world, local }, box: { min, max } }: Block, at: Vector3) {
  const spot = at.clone().applyMatrix4(local), near = spot.clone().clamp(min, max), outside = near.x !== spot.x || near.z !== spot.z;
  if (!outside) {
    const ways = [spot.x - min.x, max.x - spot.x, spot.z - min.z, max.z - spot.z], way = ways.indexOf(Math.min(...ways));
    if (way < 2) near.x = way ? max.x : min.x;
    else near.z = way === 3 ? max.z : min.z;
  }
  const side = near.applyMatrix4(world).sub(at).setY(0), apart = side.length();
  return { side: side.divideScalar(outside ? -apart : apart || 1), apart: outside ? apart : -apart };
}

/** The nearest place on the surface of a piece of gear, with all of the foot on it if there is room. */
function place({ gear, world, local, unit }: Piece, outline: Outline, at: Vector3) {
  if (!gear.surface) return;
  const { min, max } = gear.surface, spot = at.clone().applyMatrix4(local), foot = outline.foot / unit;
  const fit = (value: number, low: number, high: number) => (high - low > 2 * foot ? MathUtils.clamp(value, low + foot, high - foot) : (low + high) / 2);
  spot.set(fit(spot.x, min.x, max.x), gear.top!, fit(spot.z, min.y, max.y)).applyMatrix4(world).y -= outline.bottom;
  return spot;
}
