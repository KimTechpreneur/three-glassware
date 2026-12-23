import { CylinderGeometry, Matrix3, ShaderMaterial, Sphere, Vector2, Vector3 } from "three";
import type { Vessel } from "../vessel.ts";
import { VesselEffect } from "./effect.ts";
import { INSIDE } from "./inside.ts";
import { noise } from "./noise.ts";
import { SHELL } from "./shader.ts";

/** How much the rising column widens for every metre. */
const WIDENS = 0.24;
/** How fast a change of `rate` shows, per second. */
const TURNS = 1.5;

const at = new Vector3();

const VERTEX = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  uniform vec2 uReach;
  uniform vec3 uHull, uStart;
  varying vec3 vNear, vAlong;
  void main() {
    // An upright pipe round everything the steam can reach.
    vNear = position * uHull + vec3(0.0, uStart.y + uReach.y - uHull.y, 0.0);
    vec4 mvPosition = modelViewMatrix * vec4(vNear, 1.0);
    vAlong = (isPerspectiveMatrix(projectionMatrix) ? mvPosition.xyz : vec3(0.0, 0.0, -1.0)) * mat3(modelViewMatrix);
    gl_Position = projectionMatrix * mvPosition;
    #include <logdepthbuf_vertex>
  }`;

const FRAGMENT = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_fragment>
  ${INSIDE}
  uniform float uRise, uSeed, uSteam, uMouth;
  uniform vec2 uReach;
  uniform vec3 uStart;
  uniform mat3 uTip;
  uniform mediump sampler3D uNoise;
  varying vec3 vNear, vAlong;

  const int STEPS = 20;
  float lumps(vec3 at) { return textureLod(uNoise, at, 0.0).r; }

  ${SHELL}

  // How much steam can be at a point, then how far it is from one of the thin sheets that steam folds into.
  vec2 steamAt(vec3 at) {
    vec3 held = uTip * at + vec3(0.0, uFloor + uTall, 0.0), from = at - uStart;
    float high = from.y, share = high / uReach.y, grown = 1.0 + max(high, 0.0) * ${WIDENS} / uMouth;
    vec2 sway = vec2(sin(high * 0.9 / uMouth - uRise * 5.0 + uSeed), cos(high * 0.7 / uMouth - uRise * 4.1 + uSeed * 2.0)) * 0.16 * uMouth * (grown - 1.0);
    vec2 side = from.xz - sway;
    // Below the mouth it fills the glass, thinnest at the wall. Just under the mouth it starts to turn into the column.
    float gap = radiusAt(held.y) - length(held.xz), over = dot(held, uFace) - uSurface, across = length(side) / (uMouth * grown);
    float free = smoothstep(-0.5 * uMouth, 0.0, held.y - uFloor - uTall), filled = (1.0 - free) * 0.6 * smoothstep(0.0, 0.3 * uMouth, gap) * smoothstep(0.0, 0.25 * uMouth, over);
    if (filled <= 0.0 && across > 1.4 || free < 1.0 && gap <= 0.0) return vec2(0.0, 4.0);
    // The pattern widens with the column, as gas that spreads does.
    vec3 seat = vec3(side.x / grown, high * 0.6 / sqrt(grown), side.y / grown) / (uMouth * 3.4) + uSeed * 0.137;
    seat.y -= uRise;
    vec3 wide = seat * 0.45 + vec3(0.0, uRise * 0.12, 0.0);
    float a = lumps(wide) - 0.5, b = lumps(wide.zxy + 0.37) - 0.5;
    // Higher up the column frays and thins out.
    float frays = min(1.0, 3.0 * share), column = smoothstep(1.0, 0.35, across + 1.3 * b * frays) * smoothstep(-0.4 * uMouth, 0.2 * uMouth, high);
    column *= pow(clamp(1.0 - share + 0.7 * a * frays, 0.0, 1.0), 1.4) * smoothstep(1.0, 0.8, share);
    float room = filled + free * column;
    if (room <= 0.0) return vec2(0.0, 4.0);
    seat += vec3(a, 0.4 * (a - b), b) * 0.6;
    return vec2(room, (lumps(seat) - 0.5) / 0.11);
  }

  // Where a line of sight goes into an upright pipe and out of it again.
  vec2 through(vec3 at, vec3 way, float radius, float low, float high) {
    float around = dot(way.xz, way.xz) + 1e-6, across = dot(at.xz, way.xz), rise = abs(way.y) < 1e-4 ? 1e-4 : way.y;
    float root = across * across - around * (dot(at.xz, at.xz) - radius * radius), a = (low - at.y) / rise, b = (high - at.y) / rise;
    if (root <= 0.0) return vec2(1.0, 0.0);
    root = sqrt(root);
    return vec2(max((-across - root) / around, min(a, b)), min((root - across) / around, max(a, b)));
  }

  void main() {
    #include <logdepthbuf_fragment>
    vec3 way = normalize(vAlong);
    // Look at the column above the mouth and at the glass below it, and at nothing round them.
    float brim = uFloor + uTall;
    vec2 column = through(vNear - uStart, way, uReach.x, -0.4 * uMouth, uReach.y), glass = through(uTip * vNear + vec3(0.0, brim, 0.0), uTip * way, 0.5 * uWidth, uFloor, brim);
    if (column.x >= column.y) column = glass;
    if (glass.x >= glass.y) glass = column;
    float near = max(0.0, min(column.x, glass.x)), far = max(column.y, glass.y);
    if (near >= far) discard;
    float stride = (far - near) / float(STEPS), offset = 0.35 + 0.3 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), thick = 0.0;
    vec2 last = steamAt(vNear + way * (near + (offset - 1.0) * stride));
    for (int i = 0; i < STEPS; i++) {
      vec2 next = steamAt(vNear + way * (near + (float(i) + offset) * stride));
      float room = 0.5 * (last.x + next.x);
      if (room > 0.0) thick += room * (0.3 * stride + shell(last.y, next.y, stride));
      last = next;
    }
    float hidden = 1.0 - exp(-thick * pow(uSteam, 0.7) / uMouth);
    if (hidden < 0.004) discard;
    gl_FragColor = vec4(mix(vec3(0.8, 0.83, 0.87), vec3(0.6, 0.63, 0.67), hidden), hidden);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** Vapour that gathers above a hot liquid and leaves by the highest side of the mouth. */
export class Steam extends VesselEffect {
  /** From 0 for none, through wisps over hot water, to 1 for a full boil. */
  rate = 0;
  private readonly uniforms;

  constructor(vessel: Vessel, seed = 1) {
    const uniforms = {
      uRise: { value: 0 }, uSeed: { value: seed * 1.7 }, uSteam: { value: 0 }, uMouth: { value: 0 }, uNoise: { value: noise() },
      uReach: { value: new Vector2() }, uHull: { value: new Vector3() }, uStart: { value: new Vector3() }, uTip: { value: new Matrix3() },
    };
    super(vessel, new CylinderGeometry(1, 1, 1, 32).translate(0, 0.5, 0), new ShaderMaterial({
      uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false,
    }));
    Object.assign(uniforms, this.inside.uniforms);
    this.uniforms = uniforms;
    const radius = uniforms.uMouth.value = this.inside.radius(this.inside.brim);
    // The column's widest radius and its height.
    const high = 0.05 + 3 * radius;
    uniforms.uReach.value.set(radius + 1.2 * WIDENS * high, high);
    this.geometry.boundingSphere = new Sphere(new Vector3(), this.inside.brim + high);
    // Over the front of the glass, since most of it is above the mouth.
    this.renderOrder = 3;
  }

  override update(seconds: number) {
    if (this.rate > 0 || this.visible) super.update(seconds);
  }

  // It stands upright on the middle of the mouth, however the vessel leans.
  override updateMatrixWorld() {
    super.updateMatrixWorld();
    const { inside: { brim, floor, widest }, matrixWorld, uniforms: { uTip, uStart, uHull, uReach, uMouth: { value: radius } } } = this;
    const unit = at.setFromMatrixColumn(matrixWorld, 1).length(), { x, y, z } = at.divideScalar(unit), lean = Math.sqrt(Math.max(0, 1 - y * y));
    uTip.value.setFromMatrix4(matrixWorld).transpose().multiplyScalar(1 / unit);
    uStart.value.set(-x * y, 1 - y * y, -z * y).multiplyScalar(0.55 * radius);
    const wide = Math.max(widest + lean * (brim - floor), uReach.value.x + uStart.value.length());
    uHull.value.set(wide, uStart.value.y + uReach.value.y + (brim - floor) * Math.max(0, y) + widest * lean, wide);
    matrixWorld.makeScale(unit, unit, unit).setPosition(this.vessel.getMouth(at));
  }

  protected step(dt: number) {
    const { uRise, uSteam, uMouth } = this.uniforms, wanted = this.vessel.volume > 0 ? this.rate : 0;
    uSteam.value += (wanted - uSteam.value) * TURNS * dt;
    uRise.value += ((0.035 + 0.05 * uSteam.value) / uMouth.value / 3.4) * dt;
  }

  protected show() { this.visible = this.uniforms.uSteam.value > 0.01; }
}
