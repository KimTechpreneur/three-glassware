import { Color, type IUniform } from "three";
import { turned } from "../shapes.ts";
import type { Vessel } from "../vessel.ts";
import { levelOf } from "../volume.ts";
import { VesselEffect } from "./effect.ts";
import { INSIDE, IN_FRONT } from "./inside.ts";
import { noise } from "./noise.ts";
import { Plume } from "./plume.ts";
import { HAZE, IN_LIQUID, shaded } from "./shader.ts";

/** The liquid above the bed is worked out in this many level layers. */
const LAYERS = 24;

/** How fast a loose clump sinks, in metres per second, and how long new solid takes to spread from where it formed. */
const SINKS = 0.0045;
const SPREADS = 1.6;

const look = (uniforms: Record<string, IUniform>) => shaded("precipitate", uniforms, { roughness: 1, transparent: true, depthWrite: false }, {
  head: `${INSIDE}
    varying vec3 vNear, vAlong;`,
  "#include <project_vertex>": `
    vec3 inner = position;
    vec4 mvPosition = modelViewMatrix * vec4(inner, 1.0);
    vAlong = (isPerspectiveMatrix(projectionMatrix) ? mvPosition.xyz : vec3(0.0, 0.0, -1.0)) * mat3(modelViewMatrix);
    vNear = inner;
    gl_Position = projectionMatrix * mvPosition;
    ${IN_FRONT}`,
}, {
  head: `${HAZE}${INSIDE}
    uniform float uLoose[${LAYERS}], uBed, uPile, uSpread, uTime;
    uniform vec3 uRest;
    uniform mat4 uTurn;
    uniform mediump sampler3D uNoise;
    varying vec3 vNear, vAlong;

    // How much solid there is at a height, as a share of what the packed bed holds.
    float cloudAt(float high) {
      float row = clamp((high - uBed) / max(uSurface - uBed, 1e-5) * ${LAYERS}.0 - 0.5, 0.0, ${LAYERS - 1}.0), low = min(floor(row), ${LAYERS - 2}.0);
      return mix(uLoose[int(low)], uLoose[int(low) + 1], row - low);
    }
    // How much a packed solid hides, per metre.
    const float THICK = 2600.0;
    float lumps(vec3 at) { return texture(uNoise, at).r; }
    // Turned off the axes, so that the grid of the noise never lines up with the vessel.
    const mat3 ASKEW = mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6);
    vec3 drift(vec3 at) { return ASKEW * ((at + uRest * uTime * ${SINKS * 0.6}) * vec3(17.0, 9.0, 17.0)); }

    // Loose solid at a point. A little hangs in ragged clumps, a lot is an even milk.
    float looseAt(vec3 at) {
      vec3 seat = drift(at);
      float wide = lumps(seat), fine = lumps(seat * 3.1 + 0.4), aside = length(at.xz) / radiusAt(at.y) / uSpread;
      float solid = cloudAt(dot(at, uRest) + (wide * 0.7 + fine * 0.3 - 0.5) * 0.02) * exp(-aside * aside) * (1.0 + 1.0 / (uSpread * uSpread));
      float clump = smoothstep(0.32, 0.72, wide * 0.55 + fine * 0.45);
      return solid * mix(0.25 + min(0.7, solid * 14.0), 1.9, clump);
    }
    bool within(vec3 at) { return length(at.xz) < radiusAt(at.y) * 0.985 && at.y > uFloor; }`,
  "#include <color_fragment>": `
    vec3 way = normalize(vAlong), normal = vec3(0.0), nonPerturbedNormal;
    // The stretch of the line of sight that can hold solid, on from the near wall.
    float around = dot(way.xz, way.xz) + 1e-6, across = dot(vNear.xz, way.xz), climb = dot(way, uUp), near = 0.0, far = uWidth;
    for (int i = 0; i < 5; i++) {
      float radius = radiusAt(vNear.y + way.y * far);
      far = (sqrt(max(0.0, across * across - around * (dot(vNear.xz, vNear.xz) - radius * radius))) - across) / around;
    }
    if (way.y < 0.0) far = min(far, (uFloor - vNear.y) / way.y);
    if (abs(climb) < 1e-4) climb = -1e-4;
    float reach = (uSurface - dot(vNear, uUp)) / climb;
    if (climb < 0.0) near = max(0.0, reach); else far = min(far, reach);
    if (near >= far) discard;

    // Where it crosses the uneven top of the bed, and so where it meets the bed.
    float top = far, rise = dot(way, uRest);
    if (abs(rise) < 1e-4) rise = -1e-4;
    for (int i = 0; i < 3; i++)
      top = (uBed + (lumps(ASKEW * (vNear + way * top) * 31.0) - 0.5) * uPile - dot(vNear, uRest)) / rise;
    float end = far, found = rise < 0.0 ? max(near, top) : near < top ? near : far;
    bool bed = found < far && uPile > 0.0;
    if (bed) far = found;

    const int STEPS = 22;
    float stride = (far - near) / float(STEPS), offset = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float clear = 1.0, weight = 0.0;
    vec3 middle = vec3(0.0);
    for (int i = 0; i < STEPS && clear > 0.01; i++) {
      vec3 at = vNear + way * (near + (float(i) + offset) * stride);
      if (!within(at)) continue;
      float taken = clear * (1.0 - exp(-looseAt(at) * stride * THICK));
      middle += at * taken;
      weight += taken;
      clear -= taken;
    }
    vec3 local = uRest;
    float shade = 1.0;
    if (bed) {
      vec3 at = vNear + way * found;
      float grain = lumps(ASKEW * at * 170.0) - 0.5;
      local = found == 0.0 ? normalize(vec3(at.x, (radiusAt(at.y - 0.001) - radiusAt(at.y + 0.001)) * length(at.xz) / 0.002, at.z)) : normalize(uRest + 0.5 * vec3(lumps(ASKEW * at * 70.0) - 0.5, 0.0, lumps(ASKEW * at * 70.0 + 0.5) - 0.5));
      shade = 1.0 + grain * 0.22;
      float taken = clear * (1.0 - exp((found - end) * THICK));
      middle += at * taken;
      weight += taken;
      clear -= taken;
    }
    if (clear > 0.996) discard;
    middle /= weight;
    if (!bed) {
      // Clumps catch the light on the side where the solid thins out.
      vec3 seat = drift(middle), slope = vec3(lumps(seat + vec3(0.05, 0.0, 0.0)), lumps(seat + vec3(0.0, 0.05, 0.0)), lumps(seat + vec3(0.0, 0.0, 0.05))) - lumps(seat);
      local = normalize(uRest * 0.5 - way * 1.3 - slope * 2.3);
      // Light finds its way through loose solid, most of all where there is little of it.
      shade = mix(0.7, 1.3, smoothstep(0.3, 0.7, lumps(seat * 1.6))) + 0.35 * clear;
    }
    normal = nonPerturbedNormal = normalize(mat3(viewMatrix) * mat3(uTurn) * local);
    diffuseColor = vec4(dulled(diffuse) * shade * leftAfter(wayOut(middle, -way).x).rgb, 1.0 - clear);`,
  "#include <normal_fragment_begin>": "",
});

/** A solid that forms where liquids meet, clouds the liquid and settles on the floor of the vessel. */
export class Precipitate extends VesselEffect {
  /** Colour of the solid. Change it in place. */
  readonly color: Color;
  /** How much solid each cm³ that comes in makes, in cm³ once settled. */
  share = 0;
  private readonly plume: Plume;
  private readonly uniforms: Record<string, IUniform>;
  private readonly loose = new Float32Array(LAYERS);
  private readonly rest;
  private settled = 0;
  private bed = { volume: -1, up: 0 };
  private spread = 0.2;
  private coming = 0;
  private before: number;
  private time = 0;

  constructor(vessel: Vessel, seed = 1) {
    const uniforms: Record<string, IUniform> = {
      uLoose: { value: new Float32Array(LAYERS) }, uBed: { value: 0 }, uPile: { value: 0 }, uSpread: { value: 1 }, uTime: { value: 0 }, uNoise: { value: noise() }, uTurn: { value: vessel.matrixWorld },
    };
    const material = look(uniforms);
    const outline = vessel["inside"];
    super(vessel, turned([...outline, [0, outline[outline.length - 1][1]]], 64), material);
    this.rest = this.inside.up.clone();
    Object.assign(uniforms, this.inside.uniforms, { uRest: { value: this.rest } });
    this.uniforms = uniforms;
    this.color = material.color.set("#f3efe2");
    this.renderOrder = IN_LIQUID;
    this.before = vessel.volume;
    this.plume = new Plume(vessel, this.color, seed);
    this.add(this.plume);
  }

  /** All the solid there is, in cm³ once settled. */
  get amount() { return this.loose.reduce((sum, some) => sum + some, this.settled + this.coming); }

  /** Makes more solid, in cm³ once settled. */
  form(cm3: number) { this.coming += cm3; }

  override update(seconds: number) {
    const { volume } = this.vessel;
    if (volume > this.before) this.form((volume - this.before) * this.share);
    this.before = volume;
    this.plume.calm = this.calm;
    if (this.share > 0) this.plume.update(seconds);
    super.update(seconds);
  }

  protected step(dt: number) {
    this.time += dt;
    const { loose, vessel } = this, fresh = this.coming * Math.min(1, dt / SPREADS), room = Math.max(1e-6, vessel.volume - this.settled) / LAYERS;
    this.coming -= fresh;
    // Most of it starts in the upper half, where the drops slow down.
    for (let i = 0; i < LAYERS; i++) loose[i] += (fresh * 2 * (i + 0.5)) / LAYERS ** 2;
    this.spread += (dt / SPREADS) * 0.5 - (this.spread - 0.2) * (fresh / Math.max(1e-9, loose.reduce((sum, some) => sum + some)));
    const tall = Math.max(1e-5, this.inside.surface - this.uniforms.uBed.value) / LAYERS;
    for (let i = 0; i < LAYERS; i++) {
      // Crowded clumps hold each other up.
      const falls = loose[i] * Math.min(1, (SINKS * Math.max(0.05, 1 - loose[i] / room) ** 4 * dt) / tall);
      loose[i] -= falls;
      if (i > 0) loose[i - 1] += falls; else this.settled += falls;
    }
    this.rest.lerp(this.inside.up, Math.min(1, dt * 4)).normalize();
  }

  protected show(late: number) {
    const { uniforms, vessel, loose, rest } = this, room = Math.max(1e-6, vessel.volume - this.settled) / LAYERS;
    uniforms.uTime.value = this.time + late;
    uniforms.uSpread.value = Math.min(3, this.spread);
    if (Math.abs(this.bed.volume - this.settled) > 1e-4 || Math.abs(this.bed.up - rest.y) > 1e-4) {
      this.bed.volume = this.settled;
      this.bed.up = rest.y;
      uniforms.uBed.value = levelOf(vessel["inside"], this.settled, rest.y);
      uniforms.uPile.value = Math.min(0.002, (this.settled * 1e-6) / (Math.PI * this.inside.widest ** 2));
    }
    for (let i = 0; i < LAYERS; i++) uniforms.uLoose.value[i] = loose[i] / room;
    this.visible = this.amount > 1e-6;
    // The solid is drawn here layer by layer, so the liquid must not cloud over as well.
    vessel["liquid"].cloud = 0;
  }

  override dispose() {
    this.plume.dispose();
    super.dispose();
  }
}
