import type { Vector3 } from "three";

/** A pouring lip along -x: how far it sticks out, how far below the rim it starts, and half its width in radians. */
export interface Lip { length: number; depth: number; halfWidth: number }

/** Moves more of the sides of something round towards the lip, which bends most. */
export function gather(point: Vector3) {
  const off = Math.atan2(point.z, -point.x), near = off - 0.6 * Math.sin(off), radius = Math.hypot(point.x, point.z);
  point.set(-radius * Math.cos(near), point.y, radius * Math.sin(near));
}

/** How far the lip of glass with its rim at height `top` pulls a point out. */
export function pull({ length, depth, halfWidth }: Lip, top: number, { x, y, z }: Vector3) {
  const aside = Math.min(1, (1 + x / (Math.hypot(x, z) || 1)) / (1 - Math.cos(halfWidth))), up = Math.max(0, (y - top) / depth + 1);
  // Close to a cosine from the middle to the sides, but quicker to work out in a shader.
  return length * up * up * (1 - aside) ** 2 * (1 - 0.42 * aside);
}
