import { DataTexture, LinearFilter, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3 } from "three";
import { TINT, tints } from "./light.ts";
import type { Vessel } from "./vessel.ts";

const SIZE = 64;
/** Half the width of the picture, in radii of the vessel. */
const REACH = 4;
/** Slope of the lamp: how far light travels along the bench for each step down. */
const SLANT = 1.05;
const PHOTONS = 24000;
/** How high a vessel is lifted, in metres, by the time its shade is mostly gone. */
const LIFT = 0.05;

/** Bends `way` into a surface. Returns false where the light cannot leave. */
function bent(way: Vector3, normal: Vector3, ratio: number) {
  const cos = -way.dot(normal), rest = 1 - ratio * ratio * (1 - cos * cos);
  if (rest > 0) way.multiplyScalar(ratio).addScaledVector(normal, ratio * cos - Math.sqrt(rest));
  return rest > 0;
}

/** Sends lamp light along x through a round vessel of water: red is what it blocks on the bench, and green is where that light lands. */
function trace() {
  const blocked = new Float32Array(SIZE * SIZE), passed = new Float32Array(SIZE * SIZE), tall = 1.6;
  const way = new Vector3(), at = new Vector3(), normal = new Vector3(), lamp = new Vector3();
  const land = (map: Float32Array, from: Vector3) => {
    const t = -from.y / way.y, x = Math.floor(((from.x + way.x * t) / REACH + 1) * (SIZE / 2));
    // Both halves are the same, so each ray lands twice.
    for (const side of [-1, 1]) {
      const y = Math.floor(((side * (from.z + way.z * t)) / REACH + 1) * (SIZE / 2));
      if (x >= 0 && y >= 0 && x < SIZE && y < SIZE) map[y * SIZE + x]++;
    }
  };
  for (let i = 0; i < PHOTONS; i++) {
    // Evenly spread points instead of random ones, so there is no grain. The last two soften the lamp.
    const across = (i * 0.7548776662) % 1, up = (i * 0.569840291) % 1, wide = (i * 0.8191725134) % 1, high = (i * 0.6710436067) % 1;
    lamp.set(SLANT + (high - 0.5) * 0.22, -1, (wide - 0.5) * 0.22).normalize();
    at.set(-Math.sqrt(1 - across * across), up * tall, across);
    normal.set(at.x, 0, at.z);
    way.copy(lamp);
    land(blocked, at);
    if (way.dot(normal) >= 0 || !bent(way, normal, 1 / 1.33)) continue;
    const run = (-2 * (at.x * way.x + at.z * way.z)) / (way.x ** 2 + way.z ** 2);
    if (at.y + way.y * run > 0) {
      at.addScaledVector(way, run);
      if (!bent(way, normal.set(-at.x, 0, -at.z), 1.33)) continue;
    }
    land(passed, at);
  }
  // Rays that would land in one square if nothing stood in the way.
  const full = (PHOTONS / (tall * SLANT)) * ((2 * REACH) / SIZE) ** 2, data = new Uint8Array(SIZE * SIZE * 4);
  for (let i = 0; i < SIZE * SIZE; i++) {
    data[i * 4] = Math.min(255, (blocked[i] / full) * 200);
    data[i * 4 + 1] = Math.min(255, (passed[i] / full) * 50);
  }
  const map = new DataTexture(data, SIZE, SIZE);
  map.magFilter = map.minFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}

/** How wide a vessel stands, from the parts of it near the bench. */
function footprint(vessel: Vessel) {
  vessel.updateWorldMatrix(true, true);
  const p = new Vector3(), home = vessel.matrixWorld.clone().invert();
  let radius = 0;
  vessel.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const points = part.geometry.getAttribute("position");
    for (let i = 0; i < points.count; i++) {
      p.fromBufferAttribute(points, i).applyMatrix4(part.matrixWorld).applyMatrix4(home);
      if (p.y < 0.01) radius = Math.max(radius, Math.hypot(p.x, p.z));
    }
  });
  return radius;
}

let light: DataTexture | undefined;

/** The shadow of a vessel on the bench, with the light that its liquid colours and gathers. Add it to the scene at the height of the bench. */
export class Shade extends Mesh<PlaneGeometry, ShaderMaterial> {
  constructor(vessel: Vessel) {
    light ??= trace();
    const uniforms = { uLight: { value: light }, uColor: { value: vessel.color }, uFull: { value: 0 }, uClear: { value: 1 }, uNear: { value: 1 }, uTurn: { value: new Vector2(0.86, 0.51) } };
    super(new PlaneGeometry(2 * REACH, 2 * REACH).rotateX(-Math.PI / 2), new ShaderMaterial({
      uniforms, toneMapped: false,
      vertexShader: `
        varying vec2 vAt;
        void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform sampler2D uLight;
        uniform vec3 uColor;
        uniform float uFull, uClear, uNear;
        uniform vec2 uTurn;
        varying vec2 vAt;
        void main() {
          vec2 along = vec2(dot(vAt, uTurn), dot(vAt, vec2(-uTurn.y, uTurn.x)));
          vec2 light = texture2D(uLight, along / ${(2 * REACH).toFixed(1)} + 0.5).rg * vec2(1.275, 5.1);
          float away = length(vAt), contact = 0.55 * exp(-3.0 * max(away - 0.96, 0.0)) * smoothstep(3.0, 1.0, away);
          vec3 tint = pow(max(uColor, vec3(0.002)), vec3(0.5));
          vec3 lamp = mix(vec3(-0.12 * light.r), light.g * tint * uClear - light.r, uFull), room = mix(vec3(0.5), 1.0 - 0.6 * tint, uFull);
          gl_FragColor = vec4(clamp((1.0 + 0.62 * uNear * lamp) * (1.0 - contact * uNear * room), 0.0, 2.0), 1.0);
          ${TINT}
        }`,
    }));
    tints(this.material);
    this.renderOrder = -1;
    this.frustumCulled = false;
    const radius = footprint(vessel);
    vessel.addEventListener("dispose", () => {
      this.removeFromParent();
      this.geometry.dispose();
      this.material.dispose();
    });
    this.onBeforeRender = () => {
      // Stays on the bench under the vessel, however the vessel is moved.
      const { elements: from } = vessel.matrixWorld, { elements: to } = this.matrixWorld, unit = Math.hypot(from[4], from[5], from[6]);
      const bench = to[13];
      this.matrixWorld.makeScale(unit * radius, 1, unit * radius).setPosition(from[12], bench, from[14]);
      uniforms.uNear.value = Math.exp(-Math.max(0, from[13] - bench) / (LIFT * unit));
      uniforms.uClear.value = 1 - vessel.cloud;
      uniforms.uFull.value = Math.min(1, (vessel.volume / vessel.capacity) * 3);
    };
  }
}
