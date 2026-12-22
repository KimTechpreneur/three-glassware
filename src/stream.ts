import { CylinderGeometry, Mesh, Vector3, type Material } from "three";

const Y = new Vector3(0, 1, 0);

/** A falling stream. Its shape is rewritten in place, so it can follow a moving vessel every frame. */
export class Stream extends Mesh<CylinderGeometry, Material> {
  constructor(material: Material) {
    super(new CylinderGeometry(1, 1, 1, 10, 16, true), material);
    this.frustumCulled = false;
  }

  /** Curves the stream like thrown water, level at `from` and landing at `to`. */
  aim(from: Vector3, to: Vector3, radius: number) {
    const { position, normal, uv } = this.geometry.attributes, drop = to.y - from.y;
    const across = new Vector3(to.x - from.x, 0, to.z - from.z), side = new Vector3().crossVectors(across, Y);
    if (side.lengthSq() < 1e-12) side.set(0, 0, 1);
    side.normalize();
    const back = new Vector3(), out = new Vector3(), at = new Vector3();
    for (let i = 0; i < position.count; i++) {
      const t = 1 - uv.getY(i), turn = uv.getX(i) * Math.PI * 2;
      back.copy(across).setY(drop * (2 * t + 0.1)).normalize().negate();
      out.crossVectors(back, side).multiplyScalar(Math.sin(turn)).addScaledVector(side, Math.cos(turn));
      normal.setXYZ(i, out.x, out.y, out.z);
      // It thins as it speeds up.
      at.copy(from).addScaledVector(across, t).addScaledVector(out, radius * (1 - 0.35 * t));
      position.setXYZ(i, at.x, at.y + (drop * (t * t + 0.1 * t)) / 1.1, at.z);
    }
    position.needsUpdate = normal.needsUpdate = true;
  }
}
