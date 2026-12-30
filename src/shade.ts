import { DataTexture, LinearFilter, Matrix4, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3, type Object3D } from "three";
import { nearness, REACH, SLANT, WAY, type Cast } from "./cast.ts";
import type { Gear } from "./gear/gear.ts";
import { TINT, tints } from "./light.ts";
import { Vessel } from "./vessel.ts";

const SIZE = 64;
const PHOTONS = 24000;
/** How far above a surface a shade is drawn, in metres, so that it does not flicker there. */
const ABOVE = 0.0002;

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

const flat = `${(2 * REACH).toFixed(1)}`;
const at = new Vector3();
let light: DataTexture | undefined;

/** The surface that an item stands on or is held above, if it belongs to a piece of gear with one. */
function surfaceUnder(vessel: Vessel) {
  for (let up = vessel.parent as Gear | null; up; up = up.parent as Gear | null) {
    // Most parents are not gear. Asking for the class would load it for people who do not use it.
    if (!up.surface) continue;
    const { min, max } = up.surface;
    up.worldToLocal(at.setFromMatrixPosition(vessel.matrixWorld));
    // A test tube stands a little deeper, in a hollow.
    if (at.y > up.top! - 0.006 && at.x > min.x && at.x < max.x && at.z > min.y && at.z < max.y) return up;
  }
}

/** Round, with the light that its liquid colours and gathers. */
function castOfVessel(vessel: Vessel): Cast {
  light ??= trace();
  const uniforms = {
    uLight: { value: light }, uColor: { value: vessel.color }, uFull: { value: 0 }, uClear: { value: 1 }, uNear: { value: 1 }, uTall: { value: 1 }, uTurn: { value: new Vector2(...WAY) }, uEdge: { value: new Matrix4() },
  };
  const radius = footprint(vessel), inside = vessel["inside"], middle = new Vector2(), half = new Vector2(), edge = uniforms.uEdge.value;
  // The light was traced for a tall vessel. A dish lower than half its radius gathers none.
  uniforms.uTall.value = Math.min(1, Math.max(0, (2 * inside[inside.length - 1][1]) / radius - 1));
  return {
    uniforms,
    code: `
      vec2 along = vec2(dot(vAt, uTurn), dot(vAt, vec2(-uTurn.y, uTurn.x)));
      // A low dish stands on its own shade, and light goes straight through its liquid.
      float under = smoothstep(1.12, 0.92, length(along - vec2(0.1, 0.0)));
      vec2 light = mix(vec2(under), texture2D(uLight, along / ${flat} + 0.5).rg * vec2(1.275, 5.1), uTall);
      float away = length(vAt), contact = 0.55 * exp(-3.0 * max(away - 0.96, 0.0)) * smoothstep(3.0, 1.0, away);
      vec3 tint = pow(max(uColor, vec3(0.002)), vec3(0.5));
      vec3 lamp = mix(vec3(-0.12 * light.r), light.g * tint * uClear - light.r, uFull), room = mix(vec3(0.5), 1.0 - 0.6 * tint, uFull);
      vec3 shade = (1.0 + 0.62 * uNear * lamp) * (1.0 - contact * uNear * room);
      // Coloured light is dimmed as a whole to what a white bench can show. Cut off channel by channel, orange would turn yellow.
      float most = max(shade.r, max(shade.g, shade.b)), can = mix(1.1, 2.0, min(tint.r, min(tint.g, tint.b)));
      shade *= min(can / most, 1.0);`,
    place(world, bench) {
      const { elements: from } = vessel.matrixWorld, unit = Math.hypot(from[4], from[5], from[6]), gear = surfaceUnder(vessel);
      // Nothing is cut off on the bench, which has no edges here.
      edge.makeScale(0, 0, 0);
      if (gear) bench = gear.localToWorld(at.setY(gear.top!)).y + ABOVE * unit;
      world.makeScale(unit * radius, 1, unit * radius).setPosition(from[12], bench, from[14]);
      if (gear) {
        gear.surface!.getCenter(middle);
        gear.surface!.getSize(half).multiplyScalar(0.5);
        edge.makeScale(half.x, 1, half.y).setPosition(middle.x, 0, middle.y).premultiply(gear.matrixWorld).invert().multiply(world);
      }
      uniforms.uNear.value = nearness((from[13] - bench) / unit);
      uniforms.uClear.value = 1 - vessel.cloud;
      uniforms.uFull.value = Math.min(1, (vessel.volume / vessel.capacity) * 3);
    },
  };
}

/**
 * The shadow of a vessel or a piece of gear. Add it to the scene at the height of the bench, and it follows.
 * The shadow of a vessel on a stand's plate, a tripod or a hotplate falls there. Light through a liquid is coloured and gathered by it.
 */
export class Shade extends Mesh<PlaneGeometry, ShaderMaterial> {
  constructor(item: Vessel | Gear) {
    const { uniforms, code, place } = item instanceof Vessel ? castOfVessel(item) : item.cast();
    super(new PlaneGeometry(2 * REACH, 2 * REACH).rotateX(-Math.PI / 2), new ShaderMaterial({
      uniforms, toneMapped: false,
      vertexShader: `
        uniform mat4 uEdge;
        varying vec2 vAt, vEdge;
        void main() {
          vAt = position.xz;
          vEdge = (uEdge * vec4(position, 1.0)).xz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D uLight;
        uniform vec3 uColor;
        uniform float uFull, uClear, uNear, uTall;
        uniform vec2 uTurn;
        varying vec2 vAt, vEdge;
        void main() {
          if (max(abs(vEdge.x), abs(vEdge.y)) > 1.0) discard;
          ${code}
          gl_FragColor = vec4(clamp(shade, 0.0, 2.0), 1.0);
          ${TINT}
        }`,
    }));
    tints(this.material);
    this.renderOrder = -1;
    this.frustumCulled = false;
    (item as Object3D).addEventListener("dispose", () => {
      this.removeFromParent();
      this.geometry.dispose();
      this.material.dispose();
      uniforms.uLight.value.dispose();
    });
    this.onBeforeRender = () => {
      this.updateWorldMatrix(false, false);
      place(this.matrixWorld, this.matrixWorld.elements[13]);
    };
  }
}
