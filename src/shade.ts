import { DataTexture, LinearFilter, Matrix4, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3, type IUniform, type Object3D } from "three";
import { Gear } from "./gear/gear.ts";
import { Shadow } from "./gear/shadow.ts";
import { TINT, tints } from "./light.ts";
import type { Vessel } from "./vessel.ts";

const SIZE = 64;
/** Half the width of a shade before it is scaled. For a vessel that is in radii. */
const REACH = 4;
/** Slope of the lamp: how far light travels along the bench for each step down. */
const SLANT = 1.05;
const PHOTONS = 24000;
/** How high a vessel is lifted, in metres, by the time its shade is mostly gone. */
const LIFT = 0.05;
/** The way that the lamp's light goes along the bench, as x and z. */
const WAY = [0.86, 0.51] as const;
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

/** What differs between the shades of things: how the light is worked out, and where the shade lies. */
interface Cast {
  uniforms: Record<string, IUniform>;
  /** GLSL that sets `shade`, which multiplies the bench. */
  code: string;
  /** Puts the shade in place for this frame. It is given the height of the bench. */
  place(world: Matrix4, bench: number): void;
}

const flat = `${(2 * REACH).toFixed(1)}`;
const at = new Vector3();
let light: DataTexture | undefined;

/** The surface that an item stands on or is held above, if it belongs to a piece of gear with one. */
function surfaceUnder(vessel: Vessel) {
  for (let up = vessel.parent; up; up = up.parent) {
    if (!(up instanceof Gear) || !up.surface) continue;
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
    uLight: { value: light }, uColor: { value: vessel.color }, uFull: { value: 0 }, uClear: { value: 1 }, uNear: { value: 1 }, uTurn: { value: new Vector2(...WAY) }, uEdge: { value: new Matrix4() },
  };
  const radius = footprint(vessel), middle = new Vector2(), half = new Vector2(), edge = uniforms.uEdge.value;
  return {
    uniforms,
    code: `
      vec2 along = vec2(dot(vAt, uTurn), dot(vAt, vec2(-uTurn.y, uTurn.x)));
      vec2 light = texture2D(uLight, along / ${flat} + 0.5).rg * vec2(1.275, 5.1);
      float away = length(vAt), contact = 0.55 * exp(-3.0 * max(away - 0.96, 0.0)) * smoothstep(3.0, 1.0, away);
      vec3 tint = pow(max(uColor, vec3(0.002)), vec3(0.5));
      vec3 lamp = mix(vec3(-0.12 * light.r), light.g * tint * uClear - light.r, uFull), room = mix(vec3(0.5), 1.0 - 0.6 * tint, uFull);
      vec3 shade = (1.0 + 0.62 * uNear * lamp) * (1.0 - contact * uNear * room);`,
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
      uniforms.uNear.value = Math.exp(-Math.max(0, from[13] - bench) / (LIFT * unit));
      uniforms.uClear.value = 1 - vessel.cloud;
      uniforms.uFull.value = Math.min(1, (vessel.volume / vessel.capacity) * 3);
    },
  };
}

/** In the shape of the parts near the bench. */
function castOfGear(gear: Gear): Cast {
  const shadow = new Shadow(gear, SLANT), { min, max } = shadow.area, local = new Matrix4(), uniforms = { uLight: { value: shadow.map }, uNear: { value: 1 }, uEdge: { value: new Matrix4().makeScale(0, 0, 0) } };
  let lit = Infinity;
  return {
    uniforms,
    code: `
      vec2 blocked = texture2D(uLight, vAt / ${flat} + 0.5).rg;
      vec3 shade = vec3((1.0 - 0.62 * uNear * blocked.r) * (1.0 - uNear * blocked.g));`,
    place(world, bench) {
      const { elements: from } = gear.matrixWorld, unit = Math.hypot(from[4], from[5], from[6]), turn = Math.atan2(-from[2], from[0]);
      if (Math.abs(turn - lit) > 0.01) {
        const [x, z] = WAY, cos = Math.cos(turn) * SLANT, sin = Math.sin(turn) * SLANT;
        shadow.light(x * cos - z * sin, x * sin + z * cos);
        lit = turn;
      }
      local.makeScale((max.x - min.x) / (2 * REACH), 1, (max.y - min.y) / (2 * REACH)).setPosition((min.x + max.x) / 2, 0, (min.y + max.y) / 2);
      world.makeRotationY(turn).scale(at.set(unit, 1, unit)).setPosition(from[12], bench, from[14]).multiply(local);
      uniforms.uNear.value = Math.exp(-Math.max(0, from[13] - bench) / (LIFT * unit));
    },
  };
}

/**
 * The shadow of a vessel or a piece of gear. Add it to the scene at the height of the bench, and it follows.
 * The shadow of a vessel on a stand's plate, a tripod or a hotplate falls there. Light through a liquid is coloured and gathered by it.
 */
export class Shade extends Mesh<PlaneGeometry, ShaderMaterial> {
  constructor(item: Vessel | Gear) {
    const { uniforms, code, place } = item instanceof Gear ? castOfGear(item) : castOfVessel(item);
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
        uniform float uFull, uClear, uNear;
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
