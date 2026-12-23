import { Group, Mesh, Raycaster, Vector3, type Object3D } from "three";

/** A piece of equipment. Equal pieces share their shapes. */
export abstract class Gear extends Group {
  private readonly parts: Object3D[] = [];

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

  /** Frees the memory this piece uses on the graphics chip. What it holds stays as it is. */
  override dispose() {
    for (const own of this.parts) own.traverse((part) => {
      if (!(part instanceof Mesh)) return;
      part.geometry.dispose();
      part.material.map?.dispose();
    });
  }
}

const ray = new Raycaster();

/** Where a line from one point towards another meets an item, as distances from the first, nearest first. All in the item's own space. */
export function meet(item: Object3D, from: Vector3, to: Vector3) {
  item.updateWorldMatrix(true, true);
  const start = item.localToWorld(from.clone()), way = item.localToWorld(to.clone()).sub(start), unit = way.length() / to.distanceTo(from);
  ray.set(start, way.normalize());
  return ray.intersectObject(item).map(({ distance }) => distance / unit);
}
