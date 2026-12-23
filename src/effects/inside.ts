import { Vector3 } from "three";
import type { Vessel } from "../vessel.ts";

const ROWS = 64;
const spot = new Vector3();

/** The space inside a vessel, in its own metres, as scripts and shaders both see it. */
export class Inside {
  readonly floor: number;
  readonly brim: number;
  readonly widest: number;
  /** Straight up in the world, and the way the surface faces, as the vessel sees them. They differ while the liquid swings. */
  readonly up = new Vector3(0, 1, 0);
  readonly face = new Vector3(0, 1, 0);
  readonly uniforms = {
    uRadii: { value: new Float32Array(ROWS) }, uFloor: { value: 0 }, uTall: { value: 1 }, uFace: { value: this.face }, uSurface: { value: 0 },
    uWidth: { value: 0 },
  };
  private readonly vessel: Vessel;

  constructor(vessel: Vessel) {
    this.vessel = vessel;
    const outline = vessel["inside"], radii = this.uniforms.uRadii.value;
    this.floor = this.uniforms.uFloor.value = outline[0][1];
    this.brim = outline[outline.length - 1][1];
    const tall = this.uniforms.uTall.value = this.brim - this.floor;
    for (let row = 0; row < ROWS; row++) {
      // Rows sit closer together near the floor, where round bottoms curve most.
      const h = this.floor + tall * (row / (ROWS - 1)) ** 2;
      for (let i = 1; i < outline.length; i++) {
        const [r0, h0] = outline[i - 1], [r1, h1] = outline[i];
        if (h < h0 - 1e-9 || h > h1 + 1e-9) continue;
        radii[row] = Math.max(radii[row], h1 - h0 < 1e-9 ? Math.max(r0, r1) : r0 + ((r1 - r0) * (h - h0)) / (h1 - h0));
      }
    }
    this.widest = Math.max(...radii);
    this.uniforms.uWidth.value = 2 * this.widest;
    this.look();
  }

  /** How far along `face` the liquid's surface lies. */
  get surface() { return this.uniforms.uSurface.value; }

  /** The inner radius at a height. */
  radius(height: number) {
    const { uRadii: { value: radii }, uTall: { value: tall } } = this.uniforms;
    const row = Math.sqrt(Math.min(1, Math.max(0, (height - this.floor) / tall))) * (ROWS - 1), low = Math.min(ROWS - 2, Math.floor(row));
    return radii[low] + (radii[low + 1] - radii[low]) * (row - low);
  }

  /** Height of the glass below a point this far from the middle. */
  bottom(across: number) {
    const { uRadii: { value: radii }, uTall: { value: tall } } = this.uniforms;
    let row = 0;
    while (row < ROWS - 1 && radii[row] < across) row++;
    const low = Math.max(0, row - 1), part = row ? (across - radii[low]) / (radii[row] - radii[low] || 1) : 0;
    return this.floor + tall * ((low + part) / (ROWS - 1)) ** 2;
  }

  /** Takes in how the vessel stands now, how full it is and how its liquid swings. */
  look() {
    const { vessel } = this, { x, y, z } = vessel.normal;
    vessel.updateWorldMatrix(true, false);
    const e = vessel.matrixWorld.elements, unit = Math.sqrt(e[4] ** 2 + e[5] ** 2 + e[6] ** 2) || 1;
    this.up.set(e[1], e[5], e[9]).divideScalar(unit);
    this.face.set(e[0] * x + e[1] * y + e[2] * z, e[4] * x + e[5] * y + e[6] * z, e[8] * x + e[9] * y + e[10] * z).divideScalar(unit);
    this.uniforms.uSurface.value = ((vessel.surfaceAt(spot.setFromMatrixPosition(vessel.matrixWorld)) - e[13]) * y) / unit;
  }
}

/** Shader code for the same space, for a point in the vessel's own metres. */
export const INSIDE = /* glsl */ `
  uniform float uRadii[${ROWS}], uFloor, uTall, uSurface, uWidth;
  uniform vec3 uFace;
  float radiusAt(float height) {
    float row = sqrt(clamp((height - uFloor) / uTall, 0.0, 1.0)) * ${ROWS - 1}.0, low = min(floor(row), ${ROWS - 2}.0);
    return mix(uRadii[int(low)], uRadii[int(low) + 1], row - low);
  }`;

/** Shader code that lays a disc of radius 1 on a level plane, out to the glass. The plane faces `face`, `far` along it. */
export const LAID = /* glsl */ `
  vec3 laid(vec2 disc, vec3 face, float far) {
    vec3 at = vec3(0.0, far / face.y, 0.0);
    for (int i = 0; i < 5; i++) {
      at.xz = disc * radiusAt(at.y);
      at.y = (far - dot(at.xz, face.xz)) / face.y;
    }
    return at;
  }`;
