import { MathUtils, Plane, Vector3, type Ray } from "three";

const UP = new Vector3(0, 1, 0);

/**
 * Where a hand that took hold at `from` is once its pointer has moved to `ray`.
 * It slides on the level through `from`, and climbs a wall that rises there: upright for a camera that looks from the side,
 * lying flat for one that looks from above. So up on screen means up from the side and further away from above.
 */
export function follow(ray: Ray, from: Vector3, view: Vector3, right: Vector3) {
  const flat = MathUtils.smoothstep(-view.y, 0.2, 0.7) * (Math.PI / 2);
  const climb = new Vector3().crossVectors(UP, right).multiplyScalar(Math.sin(flat)).addScaledVector(UP, Math.cos(flat));
  const wall = new Plane().setFromNormalAndCoplanarPoint(climb.cross(right).normalize(), from);
  const at = ray.intersectPlane(wall, new Vector3());
  if (!at) return from.clone();
  // Seen from low down, a small move on screen would cover a lot of bench, so the step is limited.
  if (at.y < from.y) at.addScaledVector(ray.direction, (at.y - from.y) / Math.max(-ray.direction.y, 0.3)).setY(from.y);
  return at;
}
