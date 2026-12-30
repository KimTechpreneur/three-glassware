import { Box2, Group, Mesh, Raycaster, Vector2, Vector3, type MeshStandardMaterial, type BufferGeometry, type Object3D } from "three";
import { castOfGear } from "./shadow.ts";

type Part = Mesh<BufferGeometry, MeshStandardMaterial>;

/** A piece of equipment. Equal pieces share their shapes. */
export abstract class Gear extends Group {
  /** Height of the surface that things stand on, if it has one. */
  readonly top?: number;
  /** That surface from above, with z as its second axis. */
  readonly surface?: Box2;
  private readonly parts: Object3D[] = [];

  /** What it is made of, without what it holds. */
  get meshes(): Part[] {
    const found: Part[] = [];
    for (const own of this.parts) own.traverse((part) => { if (part instanceof Mesh) found.push(part); });
    return found;
  }

  protected build(...parts: Object3D[]) {
    this.parts.push(...parts);
    this.add(...parts);
  }

  /** Takes everything off that `build` put on. */
  protected strip() {
    this.remove(...this.parts.splice(0));
  }

  override copy(source: this, recursive = true) {
    super.copy(source, false);
    if (recursive) for (const child of source.children) if (!source.parts.includes(child)) this.add(child.clone());
    return this;
  }

  /** What `Shade` draws for it. */
  cast() { return castOfGear(this); }

  /** Frees the memory this piece uses on the graphics chip. What it holds stays as it is. */
  override dispose() {
    this.dispatchEvent({ type: "dispose" });
    for (const { geometry, material } of this.meshes) {
      geometry.dispose();
      material.map?.dispose();
    }
  }
}

/** A surface for things to stand on, from its size and its middle. */
export const area = (width: number, deep: number, x = 0, z = 0) => new Box2().setFromCenterAndSize(new Vector2(x, z), new Vector2(width, deep));

const ray = new Raycaster();

/** Where a line from one point towards another meets an item, as distances from the first, nearest first. All in the item's own space. */
export function meet(item: Object3D, from: Vector3, to: Vector3) {
  item.updateWorldMatrix(true, true);
  const start = item.localToWorld(from.clone()), way = item.localToWorld(to.clone()).sub(start), unit = way.length() / to.distanceTo(from);
  ray.set(start, way.normalize());
  return ray.intersectObject(item).map(({ distance }) => distance / unit);
}
