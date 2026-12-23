import {
  DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, PlaneGeometry, type Color, type IUniform,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Vessel } from "../vessel.ts";
import { VesselEffect } from "./effect.ts";
import { INSIDE, LAID } from "./inside.ts";
import { HAZE, HAZE_LIGHT, IN_LIQUID, shaded } from "./shader.ts";

/** The most plumes at once, how long each is drawn, and the shortest time between two, in seconds. */
const PLUMES = 9;
const LASTS = 7;
const APART = 0.12;

/** Colour that carries further than this from the liquid's own is worth drawing. */
const CONTRAST = 0.02;

const look = (uniforms: Record<string, IUniform>) => shaded("plume", uniforms, { roughness: 1, transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true }, {
  head: `${INSIDE}${LAID}
    uniform float uTime, uOrder, uSeed;
    // Where it landed, when, and its volume in cm³. Then its colour and its place in the order.
    attribute vec4 aDrop, aDye;
    varying vec4 vDye;
    varying vec3 vFacing;
    varying vec2 vSheet;
    varying float vThick;

    float size, reach, own, room;
    vec3 top;

    vec2 sinking(float age) {
      const float slow = 0.45;
      return vec2(reach * age / (age + slow), reach * slow / ((age + slow) * (age + slow)));
    }

    // A twisting flow that neither gathers nor thins the water, so it folds the dye as real eddies do.
    vec3 eddy(vec3 q) { return vec3(sin(q.z) + cos(q.y), sin(q.x) + cos(q.z), sin(q.y) + cos(q.x)); }

    // The flow round a ring of water that sinks, slows down and widens.
    vec3 flow(vec3 at, float age) {
      vec2 sunk = sinking(age);
      float wide = min(size * 1.35 + 0.23 * sunk.x, room * 0.6);
      vec3 from = at - top + uFace * (size * 1.6 + sunk.x);
      float ahead = -dot(from, uFace), wide2 = wide * wide;
      vec3 side = from + uFace * ahead;
      float push = 2.4 * sunk.y * exp(-dot(from, from) / wide2);
      // The floor turns the flow outwards.
      float cling = exp(-max(at.y - uFloor, 0.0) / 0.005), free = 1.0 - cling;
      vec3 ring = side * push * (free * ahead / wide2 + 0.5 * cling / 0.005) - uFace * push * free * (1.0 - dot(side, side) / wide2);
      // Eddies die away at the glass and the surface, or dye would pile up there.
      float near = min(uSurface - dot(at, uFace), radiusAt(at.y) - length(at.xz)), grain = 2.4 / wide;
      vec3 twist = eddy(from * grain + own) + 0.5 * eddy(from.yzx * grain * 2.3 + own * 1.7);
      return ring + twist * (0.12 * sunk.y + 0.0018 * min(age, 2.0)) * free * smoothstep(0.0, min(0.004, room * 0.4), near);
    }

    vec3 keptIn(vec3 at) {
      at.xz *= min(1.0, radiusAt(at.y) * 0.985 / max(length(at.xz), 1e-5));
      at.y = max(at.y, uFloor + 0.0004);
      return at - uFace * max(0.0, dot(at, uFace) - uSurface);
    }

    // More of the sheet goes to the front of the drop, which stretches most.
    float polarOf(float row) { return PI * (1.0 - pow(1.0 - row, 1.6)); }

    // Follows a spot on the skin of the drop through the flow.
    vec3 carried(vec2 spot, float age) {
      float polar = polarOf(spot.y), turn = spot.x * PI2;
      vec3 at = top - uFace * size * 1.9 + size * vec3(0.72 * sin(polar) * cos(turn), 1.9 * cos(polar), 0.72 * sin(polar) * sin(turn));
      float then = 0.0;
      for (int i = 1; i <= 12; i++) {
        // Short steps at first, when it moves fastest.
        float now = 0.45 * (pow(1.0 + age / 0.45, float(i) / 12.0) - 1.0), step = now - then;
        at = keptIn(at + flow(at + flow(at, then) * step * 0.5, then + step * 0.5) * step);
        then = now;
      }
      return at;
    }`,
  "#include <project_vertex>": `
    bool haze = uv.x > 1.5;
    float age = uTime - aDrop.z, lasts = haze ? ${LASTS}.0 : ${LASTS * 0.7};
    // It is gone before another takes its place.
    float shown = smoothstep(0.0, 0.05, age) * (1.0 - smoothstep(lasts * 0.4, lasts, age)) * clamp((${PLUMES}.0 - uOrder + aDye.a) / 3.0, 0.0, 1.0);
    own = uSeed + aDye.a * 7.3;
    top = laid(aDrop.xy, uFace, uSurface);
    room = radiusAt(top.y);
    size = 0.0062 * pow(aDrop.w, 0.333);
    reach = min(0.042 * pow(aDrop.w / 0.05, 0.25), max(0.0, uSurface - uFloor * uFace.y - size * 3.0));
    vec3 inner = vec3(0.0), leaf = vec3(0.0, 1.0, 0.0);
    if (shown > 0.0 && !haze) {
      inner = carried(uv, age);
      vThick = aDrop.w * 1e-6 * sin(polarOf(uv.y)) * PI * 0.8 * pow(1.0 - uv.y, 0.6) * pow(abs(determinant(mat3(modelViewMatrix))), 0.667);
    } else if (shown > 0.0) {
      // The haze that is left when the folds have blurred.
      vec2 sunk = sinking(age);
      float wide = size + 0.35 * sunk.x + 0.004 * age;
      leaf = vec3(sin(uv.y * PI) * cos(uv.x * PI2), cos(uv.y * PI), sin(uv.y * PI) * sin(uv.x * PI2));
      inner = keptIn(top - uFace * (size + sunk.x * 0.8) + leaf * wide * (1.0 + 0.16 * dot(leaf, eddy(leaf * 1.7 + own + age * 0.4))));
      vThick = -aDrop.w * 1e-6 / (wide * wide * 5.0) * smoothstep(0.3, 3.0, age);
    }
    // A single drop has to be strong to be seen at all. A stream does not.
    vThick *= 3500.0 * pow(0.05 / aDrop.w, 0.65);
    vFacing = mat3(modelViewMatrix) * normalize(leaf);
    vec4 mvPosition = modelViewMatrix * vec4(inner, 1.0);
    gl_Position = shown > 0.0 ? projectionMatrix * mvPosition : vec4(2.0, 2.0, 2.0, 1.0);
    vDye = vec4(aDye.rgb, shown * smoothstep(0.0, 0.0025, uSurface - dot(inner, uFace)));
    vSheet = uv;`,
}, {
  ...HAZE_LIGHT,
  head: `${HAZE}
    varying vec4 vDye;
    varying vec3 vFacing;
    varying vec2 vSheet;
    varying float vThick;`,
  "#include <color_fragment>": `
    vec3 ray = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(vViewPosition);
    float facing = abs(dot(normalize(vFacing), ray)), thick = -vThick * facing * facing * facing;
    if (vThick > 0.0) {
      // The same dye over more area is paler, and a fold seen from its edge is darker.
      vec2 right = dFdx(vSheet), up = dFdy(vSheet);
      vec3 face = cross(dFdx(vViewPosition), dFdy(vViewPosition));
      float area = max(length(face), 1e-14);
      thick = min(vThick * abs(right.x * up.y - right.y * up.x) / area, 3.0) / length(vec2(dot(face, ray) / area, 0.14));
    }
    diffuseColor = vec4(dulled(vDye.rgb), (1.0 - exp(-thick)) * vDye.a);
    // Most of a stretched sheet is too thin to see.
    if (diffuseColor.a < 0.004) discard;`,
  "#include <normal_fragment_begin>": "vec3 normal = ray, nonPerturbedNormal = ray;",
});

/** Colour that sinks and folds into the liquid where a drop or a stream lands. It notices by itself when the vessel receives some. */
export class Plume extends VesselEffect {
  /** Colour of what comes in, such as the `color` of the vessel it is poured from. It is read each time some lands. */
  color: Color;
  private readonly uniforms: Record<string, IUniform>;
  private readonly drops: InstancedBufferAttribute;
  private readonly dyes: InstancedBufferAttribute;
  private before: number;
  private gathered = 0;
  private time = 0;
  private last = -APART;
  private order = 0;

  constructor(vessel: Vessel, color: Color, seed = 1) {
    const sheet = new PlaneGeometry(1, 1, 56, 68), haze = new PlaneGeometry(1, 1, 24, 16), { uv } = haze.attributes;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) + 2);
    const shape = new InstancedBufferGeometry().copy(mergeGeometries([sheet, haze]) as InstancedBufferGeometry);
    const drops = new InstancedBufferAttribute(new Float32Array(PLUMES * 4).fill(-LASTS * 2), 4), dyes = new InstancedBufferAttribute(new Float32Array(PLUMES * 4), 4);
    shape.setAttribute("aDrop", drops.setUsage(DynamicDrawUsage));
    shape.setAttribute("aDye", dyes.setUsage(DynamicDrawUsage));
    shape.instanceCount = PLUMES;
    const uniforms: Record<string, IUniform> = { uTime: { value: 0 }, uOrder: { value: 0 }, uSeed: { value: seed * 17 } };
    super(vessel, shape, look(uniforms));
    Object.assign(uniforms, this.inside.uniforms);
    this.renderOrder = IN_LIQUID;
    this.uniforms = uniforms;
    this.drops = drops;
    this.dyes = dyes;
    this.color = color;
    this.before = vessel.volume;
  }

  override update(seconds: number) {
    const { color, before, vessel } = this, { r, g, b } = vessel.color;
    const contrast = Math.abs(r - color.r) + Math.abs(g - color.g) + Math.abs(b - color.b);
    if (vessel.volume > before && before > 0 && contrast > CONTRAST) this.gathered += vessel.volume - before;
    this.before = vessel.volume;
    if (this.gathered > 0 || this.visible) super.update(seconds);
  }

  protected step(dt: number) {
    this.time += dt;
    if (this.gathered > 0 && this.time - this.last > APART) this.enter();
  }

  protected show(late: number) {
    this.uniforms.uTime.value = this.time + late;
    this.uniforms.uOrder.value = this.order - 1 + Math.min(1, (this.time + late - this.last) / APART);
    this.visible = this.order > 0 && this.time - this.last < LASTS;
  }

  private enter() {
    // Rings spread from where the liquid landed.
    const { r, g, b } = this.color, { x, y, z } = this.vessel["middle"], wide = this.inside.radius(y) * 1.1, i = this.order % PLUMES;
    this.drops.setXYZW(i, x / wide, z / wide, this.time, this.gathered);
    this.dyes.setXYZW(i, r, g, b, this.order++);
    this.drops.needsUpdate = this.dyes.needsUpdate = true;
    this.last = this.time;
    this.gathered = 0;
  }
}
