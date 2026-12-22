import { Vector3 } from "three";
import type { Vessel } from "../vessel.ts";

const ROWS = 64;

/** The space inside a vessel, in its own metres, as scripts and shaders both see it. */
export class Inside {
  readonly floor: number;
  readonly brim: number;
  readonly widest: number;
  /** Straight up in the world, as the vessel sees it. */
  readonly up = new Vector3(0, 1, 0);
  readonly uniforms = {
    uRadii: { value: new Float32Array(ROWS) }, uFloor: { value: 0 }, uTall: { value: 1 }, uUp: { value: this.up }, uSurface: { value: 0 },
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
    this.look();
  }

  /** How far along `up` the liquid's surface lies. */
  get surface() { return this.uniforms.uSurface.value; }

  /** The inner radius at a height. */
  radius(height: number) {
    const { uRadii: { value: radii }, uTall: { value: tall } } = this.uniforms;
    const row = Math.sqrt(Math.min(1, Math.max(0, (height - this.floor) / tall))) * (ROWS - 1), low = Math.min(ROWS - 2, Math.floor(row));
    return radii[low] + (radii[low + 1] - radii[low]) * (row - low);
  }

  /** Takes in how the vessel stands now and how full it is. */
  look() {
    this.vessel.updateWorldMatrix(true, false);
    const e = this.vessel.matrixWorld.elements, unit = Math.hypot(e[4], e[5], e[6]) || 1;
    this.up.set(e[1], e[5], e[9]).divideScalar(unit);
    this.uniforms.uSurface.value = (this.vessel.level - e[13]) / unit;
  }
}

/** Shader code for the same space, for a point in the vessel's own metres. */
export const INSIDE = /* glsl */ `
  uniform float uRadii[${ROWS}], uFloor, uTall, uSurface;
  uniform vec3 uUp;
  float radiusAt(float height) {
    float row = sqrt(clamp((height - uFloor) / uTall, 0.0, 1.0)) * ${ROWS - 1}.0, low = min(floor(row), ${ROWS - 2}.0);
    return mix(uRadii[int(low)], uRadii[int(low) + 1], row - low);
  }
  // How far it is through the liquid, and through the vessel, along a way out that starts inside.
  vec2 wayOut(vec3 at, vec3 way) {
    float radius = radiusAt(at.y), flat2 = max(dot(way.xz, way.xz), 1e-4), b = dot(at.xz, way.xz), climb = dot(way, uUp);
    float wall = (sqrt(max(0.0, b * b + flat2 * (radius * radius - dot(at.xz, at.xz)))) - b) / flat2;
    wall = min(wall, (way.y > 0.0 ? uFloor + uTall - at.y : uFloor - at.y) / (abs(way.y) < 1e-3 ? 1e-3 : way.y));
    return vec2(min(wall, climb > 1e-3 ? max(0.0, uSurface - dot(at, uUp)) / climb : 1.0), wall);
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

/** Puts what is inside a vessel just in front of its glass, so that no wall can hide it. Needs \`eyeward\`, a way out in local space. */
export const IN_FRONT = /* glsl */ `
  vec4 front = projectionMatrix * modelViewMatrix * vec4(inner + eyeward * (wayOut(inner, eyeward).y + 0.003), 1.0);
  gl_Position.z = front.z / front.w * gl_Position.w;`;
