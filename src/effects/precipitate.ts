import { Color, type IUniform } from "three";
import type { Solution } from "../chemistry/index.ts";
import { turned } from "../shapes.ts";
import type { Contents, Vessel } from "../vessel.ts";
import { levelOf } from "../volume.ts";
import { VesselEffect } from "./effect.ts";
import { INSIDE } from "./inside.ts";
import { noise } from "./noise.ts";
import { Plume } from "./plume.ts";
import { HAZE, HAZE_LIGHT, shaded } from "./shader.ts";

/** The liquid above the bed is worked out in this many level layers. */
const LAYERS = 24;

/** How fast a loose clump sinks, in metres per second, and how long new solid takes to spread from where it formed. */
const SINKS = 0.0045;
const SPREADS = 1.6;

/** How much a packed solid hides, per metre: one that hangs in loose clumps, and the finer one of a chemical reaction. */
const CLUMPS = 2600;
const FINE = 62500;
/** Centimetres of liquid that tell how strong its contents are. A thicker layer could hide everything. */
const THIN = 0.01;
/** Murk that no plume shows through, on the scale of `uMurky`. */
const MILK = 150;

const part = new Color();

const look = (uniforms: Record<string, IUniform>) => shaded("precipitate", uniforms, { roughness: 1, transparent: true, depthWrite: false }, {
  head: `${INSIDE}
    varying vec3 vNear, vAlong;`,
  "#include <project_vertex>": `
    // Just in front of the liquid, whose bent light would else shine through the thickest milk.
    vec4 mvPosition = modelViewMatrix * vec4(position + 0.001 * normal, 1.0);
    vAlong = (isPerspectiveMatrix(projectionMatrix) ? mvPosition.xyz : vec3(0.0, 0.0, -1.0)) * mat3(modelViewMatrix);
    vNear = position;
    gl_Position = projectionMatrix * mvPosition;`,
}, {
  ...HAZE_LIGHT,
  head: `${HAZE}${INSIDE}
    uniform float uLoose[${LAYERS}], uBed, uPile, uHides, uMurky, uSpread, uTime;
    uniform vec3 uRest, uTint;
    uniform mat4 uTurn;
    uniform mediump sampler3D uNoise;
    varying vec3 vNear, vAlong;

    // How much solid there is at a height, as a share of what the packed bed holds.
    float cloudAt(float high) {
      float row = clamp((high - uBed) / max(uSurface - uBed, 1e-5) * ${LAYERS}.0 - 0.5, 0.0, ${LAYERS - 1}.0), low = min(floor(row), ${LAYERS - 2}.0);
      return mix(uLoose[int(low)], uLoose[int(low) + 1], row - low);
    }
    float lumps(vec3 at) { return textureLod(uNoise, at, 0.0).r; }
    // Turned off the axes, so that the grid of the noise never lines up with the vessel.
    const mat3 ASKEW = mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6);
    vec3 drift(vec3 at) { return ASKEW * ((at + uRest * uTime * ${SINKS * 0.6}) * vec3(17.0, 9.0, 17.0)); }

    // Loose solid at a point. A little hangs in ragged clumps, a lot is an even milk.
    float looseAt(vec3 at) {
      vec3 seat = drift(at);
      float wide = lumps(seat), fine = lumps(seat * 3.1 + 0.4), aside = length(at.xz) / radiusAt(at.y) / uSpread;
      float solid = cloudAt(dot(at, uRest) + (wide * 0.7 + fine * 0.3 - 0.5) * 0.02) * exp(-aside * aside) * (1.0 + 1.0 / (uSpread * uSpread));
      float clump = smoothstep(0.32, 0.72, wide * 0.55 + fine * 0.45);
      return solid * mix(0.25 + min(0.7, solid * uHides * 0.0054), 1.9, clump);
    }
    // How far on from the near wall the line of sight leaves a pipe of this radius.
    float farAt(vec3 way, float radius) {
      float around = dot(way.xz, way.xz) + 1e-6, across = dot(vNear.xz, way.xz);
      return (sqrt(max(0.0, across * across - around * (dot(vNear.xz, vNear.xz) - radius * radius))) - across) / around;
    }`,
  "#include <color_fragment>": `
    vec3 way = normalize(vAlong), normal = vec3(0.0), nonPerturbedNormal;
    // The stretch of the line of sight that can hold solid, on from the near wall.
    float climb = dot(way, uFace), near = 0.0, most = min(farAt(way, 0.5 * uWidth), way.y < 0.0 ? (uFloor - vNear.y) / way.y : 1.0), far = most;
    for (int i = 0; i < 4; i++) far = min(most, farAt(way, radiusAt(vNear.y + way.y * far)));
    if (abs(climb) < 1e-4) climb = -1e-4;
    float reach = (uSurface - dot(vNear, uFace)) / climb;
    if (climb < 0.0) near = max(0.0, reach); else most = min(most, reach), far = min(far, reach);
    if (near >= far) discard;

    // Where it crosses the uneven top of the bed, and so where it meets the bed.
    float top = most, rise = dot(way, uRest);
    if (abs(rise) < 1e-4) rise = -1e-4;
    for (int i = 0; i < 3; i++)
      top = (uBed + (lumps(ASKEW * (vNear + way * top) * 31.0) - 0.5) * uPile - dot(vNear, uRest)) / rise;
    float found = rise < 0.0 ? max(near, top) : near < top ? near : most;
    vec3 met = vNear + way * found;
    float edge = radiusAt(met.y) * 1.01 - length(met.xz), bed = found < most && uPile > 0.0 ? clamp(edge / fwidth(edge) + 0.5, 0.0, 1.0) : 0.0;
    if (bed > 0.0) far = found;

    const int STEPS = 22;
    float stride = (far - near) / float(STEPS), offset = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float clear = 1.0, weight = 0.0;
    vec3 middle = vec3(0.0);
    for (int i = 0; i < STEPS && clear > 0.01; i++) {
      if (uMurky < 0.004) break;
      vec3 at = vNear + way * (near + (float(i) + offset) * stride);
      if (length(at.xz) > radiusAt(at.y) * 0.985) continue;
      float hides = looseAt(at) * uHides, taken = clear * (1.0 - exp(-hides * stride));
      // Dense solid stops the sight early in the step.
      middle += (at - way * max(0.0, offset * stride - 1.0 / max(hides, 1.0))) * taken;
      weight += taken;
      clear -= taken;
    }
    vec3 local = uRest;
    float shade = 1.0, deep = bed > 0.0 ? found - near : 0.0;
    if (weight > 0.002) {
      float seen = dot(middle / weight - vNear, way) - near, ragged = smoothstep(0.02, 0.3, seen / uWidth);
      deep = mix(deep, seen, weight);
      // Clumps catch the light on the side where the solid thins out.
      vec3 seat = drift(middle / weight), slope = vec3(lumps(seat + vec3(0.05, 0.0, 0.0)), lumps(seat + vec3(0.0, 0.05, 0.0)), lumps(seat + vec3(0.0, 0.0, 0.05))) - lumps(seat);
      local = normalize(uRest * 0.5 - way * 1.3 - slope * mix(0.4, 1.0, ragged));
      // Light finds its way through loose solid, most of all where there is little of it, so its hollows are never dark.
      shade = 1.22 + mix(0.06, 0.2, ragged) * (smoothstep(0.3, 0.7, lumps(seat * 1.6)) - 0.5) + 0.15 * clear;
    }
    float taken = clear * bed * (1.0 - exp((found - most) * uHides)), share = taken / max(weight + taken, 1e-4);
    if (share > 0.0) {
      vec3 seat = ASKEW * met * 70.0, bump = vec3(lumps(seat) - 0.5, 0.0, lumps(seat + 0.5) - 0.5);
      // Against the glass it faces the way the glass does.
      vec3 packed = found == 0.0 ? normalize(vec3(met.x, (radiusAt(met.y - 0.001) - radiusAt(met.y + 0.001)) * length(met.xz) / 0.002, met.z)) : normalize(uRest + 0.5 * bump);
      local = normalize(mix(local, packed, share));
      shade = mix(shade, 1.12 + 0.16 * lumps(ASKEW * met * 260.0), share);
      clear -= taken;
    }
    if (clear > 0.996) discard;
    normal = nonPerturbedNormal = normalize(mat3(viewMatrix) * mat3(uTurn) * local);
    // The liquid in front of it colours it, on the way in and on the way out.
    diffuseColor = vec4(dulled(diffuse) * shade * pow(max(uTint, 0.002), vec3(max(deep, 0.0) / uWidth + 0.35)), 1.0 - clear);`,
  "#include <normal_fragment_begin>": "",
});

/** A solid that forms where liquids meet, clouds the liquid and settles on the floor of the vessel. It follows the contents of the vessel, or `share`. */
export class Precipitate extends VesselEffect {
  /** Colour of the solid. Contents that know their `solids` set it. */
  readonly color: Color;
  /** For a vessel without contents: how much solid each cm³ that comes in makes, in cm³ once settled. */
  share = 0;
  private readonly plume: Plume;
  private readonly uniforms: Record<string, IUniform>;
  private readonly loose = new Float32Array(LAYERS);
  private readonly rest;
  private settled = 0;
  private bed = { volume: -1, up: 0 };
  private spread = 0.2;
  private coming = 0;
  private before = { volume: 0, contents: undefined as Contents | undefined };
  private time = 0;

  constructor(vessel: Vessel, seed = 1) {
    const uniforms: Record<string, IUniform> = {
      uLoose: { value: new Float32Array(LAYERS) }, uBed: { value: 0 }, uPile: { value: 0 }, uHides: { value: CLUMPS }, uMurky: { value: 0 },
      uSpread: { value: 1 }, uTime: { value: 0 }, uNoise: { value: noise() }, uTurn: { value: vessel.matrixWorld },
    };
    const material = look(uniforms), outline = vessel["inside"];
    super(vessel, turned([...outline, [0, outline[outline.length - 1][1]]], 64), material);
    this.rest = this.inside.up.clone();
    Object.assign(uniforms, this.inside.uniforms, { uRest: { value: this.rest }, uTint: { value: vessel.color } });
    this.uniforms = uniforms;
    this.color = material.color.set("#f3efe2");
    this.renderOrder = 1.5;
    this.before.volume = vessel.volume;
    this.plume = new Plume(vessel, this.color, seed);
    this.add(this.plume);
  }

  /** All the solid there is, in cm³ once settled. */
  get amount() { return this.loose.reduce((sum, some) => sum + some, this.settled + this.coming); }

  /** Makes more solid, in cm³ once settled. */
  form(cm3: number) { this.coming += cm3; }

  override update(seconds: number) {
    const { before, vessel: { contents, volume } } = this;
    if (volume !== before.volume || contents !== before.contents) {
      if (contents) this.match(contents);
      else if (volume > before.volume) this.form((volume - before.volume) * this.share);
      else this.thin(volume / before.volume);
      before.volume = volume;
      before.contents = contents;
    }
    // A plume in the liquid's own colour does not show.
    this.plume.color = this.coming > 1e-6 ? this.color : this.vessel.color;
    this.plume.calm = this.calm;
    this.plume.update(seconds);
    if (this.visible || this.coming > 1e-6) super.update(seconds);
  }

  protected step(dt: number) {
    this.time += dt;
    const { loose, vessel } = this, fresh = this.coming * Math.min(1, dt / SPREADS), room = Math.max(1e-6, vessel.volume - this.settled) / LAYERS;
    this.coming -= fresh;
    // Most of it starts in the upper half, where the drops slow down.
    for (let i = 0; i < LAYERS; i++) loose[i] += (fresh * 2 * (i + 0.5)) / LAYERS ** 2;
    this.spread += (dt / SPREADS) * 0.5 - (this.spread - 0.2) * (fresh / Math.max(1e-9, this.adrift));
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
    const { uniforms, vessel, loose, rest, adrift } = this, clear = Math.max(1e-6, vessel.volume - this.settled);
    uniforms.uTime.value = this.time + late;
    uniforms.uSpread.value = Math.min(3, this.spread);
    if (Math.abs(this.bed.volume - this.settled) > 1e-4 || Math.abs(this.bed.up - rest.y) > 1e-4) {
      this.bed.volume = this.settled;
      this.bed.up = rest.y;
      uniforms.uBed.value = levelOf(vessel["inside"], this.settled, rest.y);
      uniforms.uPile.value = Math.min(0.002, (this.settled * 1e-6) / (Math.PI * this.inside.widest ** 2));
    }
    for (let i = 0; i < LAYERS; i++) uniforms.uLoose.value[i] = (loose[i] * LAYERS) / clear;
    uniforms.uMurky.value = (adrift / clear) * uniforms.uHides.value * uniforms.uWidth.value;
    this.plume.material.visible = uniforms.uMurky.value < MILK;
    this.visible = adrift + this.settled + this.coming > 1e-6;
    // The solid is drawn here layer by layer, so the liquid must not cloud over as well.
    const { surface } = vessel["liquid"], deep = uniforms.uHides.value * uniforms.uWidth.value;
    vessel["liquid"].cloud = 0;
    if (!this.visible) return;
    // Marks on the glass want to know how high it stands where it hides most of what is behind.
    let top = LAYERS;
    while (top && uniforms.uLoose.value[top - 1] * deep < 1) top--;
    surface.uMilk.value = (uniforms.uBed.value - this.inside.surface) * (1 - top / LAYERS);
    surface.uGrains.value = this.color;
  }

  override dispose() {
    this.plume.dispose();
    super.dispose();
  }

  /** Solid that has not settled yet, in cm³ once settled. */
  private get adrift() {
    let sum = 0;
    for (const some of this.loose) sum += some;
    return sum;
  }

  /** Makes or takes away solid until there is as much as the contents say, and gives the liquid the look it has between the grains. */
  private match(contents: Contents) {
    const { color, amount, uniforms, vessel } = this, bare = contents.clone() as Solution, { solids = [] } = bare;
    const grams = solids.reduce((sum, solid) => sum + solid.grams, 0);
    if (grams > 0) color.set(0);
    for (const solid of solids) color.add(part.set(solid.color).multiplyScalar(solid.grams / grams));
    const wanted = ((-Math.log(1 - contents.cloudiness(THIN)) * 100) / (THIN * FINE)) * contents.volume;
    if (wanted > amount) this.form(wanted - amount);
    else if (amount) this.thin(wanted / amount);
    uniforms.uHides.value = FINE;
    bare["now"] = { ...bare["now"], solids: {} };
    vessel.color.setRGB(...bare.color(100 * uniforms.uWidth.value));
  }

  /** Keeps this share of all solid. */
  private thin(share: number) {
    for (let i = 0; i < LAYERS; i++) this.loose[i] *= share;
    this.coming *= share;
    this.settled *= share;
  }
}
