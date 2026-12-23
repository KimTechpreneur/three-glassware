import { BackSide, CylinderGeometry, MathUtils, ShaderMaterial, Sphere, Vector3 } from "three";
import type { Vessel } from "../vessel.ts";
import { Effect } from "./effect.ts";
import { Inside } from "./inside.ts";
import { noise } from "./noise.ts";
import { SHELL } from "./shader.ts";

/** The room the flame can fill, in radii of the barrel. A yellow flame sways more, and one that is stopped from above spreads. */
const REACH = { yellow: 2.6, blue: 1.75 };
const SPREAD = 6.5;
const TALL = 25.5;
/** How fast a change of `air` or `gas` shows, per second. */
const TURNS = 6;

const at = new Vector3(), from = new Vector3();

const VERTEX = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  uniform float uRadius;
  uniform vec3 uRoom;
  varying vec3 vFar, vAlong;
  void main() {
    vFar = position * vec3(uRoom.x, uRoom.y + uRoom.z * uRoom.x * uRoom.x, uRoom.x);
    vec4 mvPosition = modelViewMatrix * vec4(vFar * uRadius, 1.0);
    // From the eye to here. An eye without perspective is far away.
    float unit = length(modelMatrix[1].xyz) * uRadius;
    vAlong = (isPerspectiveMatrix(projectionMatrix) ? mvPosition.xyz : vec3(0.0, 0.0, -1e3 * unit)) * mat3(modelViewMatrix) / (unit * length(modelMatrix[1].xyz));
    gl_Position = projectionMatrix * mvPosition;
    #include <logdepthbuf_vertex>
  }`;

const FRAGMENT = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_fragment>
  uniform float uTime, uAir, uGas, uSeed, uLively;
  uniform vec3 uRoom;
  uniform mediump sampler3D uNoise;
  varying vec3 vFar, vAlong;

  const int STEPS = 24;

  // Everything is in radii of the barrel. The cone and the edge are signed distances to the inner cone and to the outside.
  struct Spot { float cone; float edge; float away; float up; };

  float tall, tip, beat, wild;

  Spot spotAt(vec3 at) {
    // Gas that is stopped by something above turns outwards below it.
    float out0 = length(at.xz), below = uRoom.y + uRoom.z * out0 * out0 - at.y, turn = 1.0 - pow(clamp(below / 3.0, 0.0, 1.0), 0.7);
    at = vec3(at.xz * (1.0 - turn), at.y + 1.6 * out0 * turn).xzy;
    float up = max(at.y / tall, 0.0);
    vec2 sway = vec2(sin(at.y * 0.21 - beat + uSeed) + 0.6 * sin(at.y * 0.37 - beat * 1.43), sin(at.y * 0.24 - beat * 0.87 + 2.0 + uSeed) + 0.6 * sin(at.y * 0.33 - beat * 1.61 + 1.0));
    vec2 off = at.xz - sway * wild * 0.42 * up * up;
    float away = length(off), lick = textureLod(uNoise, vec3(off * 0.09, at.y * mix(0.035, 0.06, uAir) - uTime * mix(1.1, 2.4, uAir)) + uSeed * 0.13, 0.0).r - 0.5;
    // The outside swells just above the barrel, then narrows to a tip.
    float swell = mix(1.5, 1.2, smoothstep(0.0, 0.5, uAir)), outside = mix(1.0, swell, smoothstep(0.0, 0.18, up)) * pow(max(0.0, 1.0 - pow(up, mix(1.9, 1.4, uAir))), 0.7);
    float edge = (outside - away + lick * wild * 2.0 * smoothstep(0.08, 0.9, up)) / swell - smoothstep(0.95, 1.1, up) - smoothstep(uRoom.x - 1.0, uRoom.x, out0) - (below < 0.0 ? 4.0 : 0.0);
    // Inside the cone the gas has not met the flame yet.
    float side = 0.9 * (1.0 - pow(clamp(at.y / tip, 0.0, 1.0), 1.7));
    return Spot(at.y < tip ? (away - side) * 0.96 : length(vec2(away, at.y - tip)), edge, away, up);
  }

  ${SHELL}

  void main() {
    #include <logdepthbuf_fragment>
    vec3 way = normalize(vAlong);
    float around = dot(way.xz, way.xz) + 1e-6, across = dot(vFar.xz, way.xz);
    float near = (-across - sqrt(max(0.0, across * across - around * (dot(vFar.xz, vFar.xz) - uRoom.x * uRoom.x)))) / around;
    float rise = abs(way.y) < 1e-4 ? 1e-4 : way.y;
    near = max(max(near, -length(vAlong)), min(-vFar.y / rise, (uRoom.y + uRoom.z * uRoom.x * uRoom.x - vFar.y) / rise));
    if (near >= 0.0) discard;

    float mid = smoothstep(0.1, 0.6, uAir), roar = smoothstep(0.55, 1.0, uAir), yellow = 1.0 - smoothstep(0.0, 0.3, uAir);
    // Less gas gives a lower flame, and a cone that is lower still.
    tall = (mix(23.0, 18.0, mid) + 5.0 * roar) * mix(0.2, 1.0, uGas);
    tip = mix(4.6, 5.8, roar) * mix(0.12, 1.0, uGas) * (1.0 + 0.025 * uLively * sin(uTime * 37.0 + uSeed) * sin(uTime * 23.0));
    beat = uTime * mix(8.0, 14.0, uAir);
    wild = uLively * mix(1.0, 0.22, smoothstep(0.0, 0.7, uAir));
    float thin = mix(0.3, 0.09, roar);

    float stride = -near / float(STEPS), thick = 0.0;
    vec3 light = vec3(0.0);
    Spot last = spotAt(vFar + way * near);
    for (int i = 1; i <= STEPS; i++) {
      vec3 at = vFar + way * (near + stride * (float(i) - 0.5));
      Spot next = spotAt(at + way * stride * 0.5);
      // Nothing glows this far outside.
      if (max(last.edge, next.edge) < -0.5) {
        last = next;
        continue;
      }
      float up = 0.5 * (last.up + next.up), edge = 0.5 * (last.edge + next.edge), cone = 0.5 * (last.cone + next.cone), core = smoothstep(0.1, 0.75, edge);

      // Soot that glows: transparent above the barrel, then orange, then nearly white.
      float ripe = smoothstep(0.08, 0.42, up + 0.1 * last.away);
      float soot = yellow * stride * smoothstep(0.0, 0.35, edge) * ripe * mix(0.5, 2.2, ripe);
      light += soot * mix(vec3(2.0, 0.42, 0.01), mix(vec3(2.4, 0.95, 0.04), vec3(3.2, 2.7, 0.9), ripe), core);

      // Burnt gas round the inner cone: pink and orange, then violet, then hardly there.
      vec3 warm = mix(vec3(1.5, 0.45, 0.5), vec3(1.7, 0.28, 0.03), smoothstep(0.2, 0.7, up));
      vec3 violet = mix(vec3(0.16, 0.25, 1.25), vec3(0.62, 0.3, 1.1), core), faint = mix(vec3(0.05, 0.16, 0.9), vec3(0.3, 0.1, 0.4), core);
      float body = stride * smoothstep(-0.05, 0.3, edge) * smoothstep(-0.1, 0.3, cone) * mix(0.42, 0.1, roar) + 0.12 * shell(last.edge / 0.12, next.edge / 0.12, stride);
      body *= (1.0 - smoothstep(0.5, 1.0, up)) * mix(1.0, 0.7, yellow) * (1.0 - yellow * smoothstep(0.05, 0.25, up));
      light += body * mix(mix(mix(warm, violet, smoothstep(0.3, 0.6, uAir)), faint, roar), vec3(0.08, 0.2, 1.0), yellow);

      // The inner cone: white hot with a blue edge, then clear cyan with a sharp one.
      float rim = shell(last.cone / thin, next.cone / thin, stride) * mix(1.1, 3.2, roar), fill = stride * smoothstep(0.0, -0.35, cone) * mix(1.6, 0.5, roar);
      float hot = mid * (1.0 - 0.6 * smoothstep(0.7, 1.05, at.y / tip));
      light += hot * (rim * mix(vec3(0.5, 1.0, 2.0), mix(vec3(0.2, 1.1, 2.0), vec3(0.3, 1.6, 1.3), at.y / tip), roar) + fill * mix(vec3(2.0, 2.2, 2.6), vec3(0.15, 0.8, 1.3), roar));

      // A small ring of flame holds on to the barrel.
      vec2 ring = vec2(last.away - 1.06, at.y - 0.25) / vec2(0.16, 0.22);
      float hold = stride * mid * 1.2 * exp(-dot(ring, ring));
      light += hold * vec3(0.15, 0.8, 1.2);

      thick += soot + body + hot * (rim + fill) + hold;
      last = next;
    }
    if (thick < 0.003) discard;
    gl_FragColor = vec4(light / thick, 1.0 - exp(-thick));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** The flame of a Bunsen burner. Place it at the mouth of the barrel. */
export class Flame extends Effect {
  /** How far the air hole is open: 0 for the yellow safety flame, 0.5 for a soft blue one and 1 for a roaring one. */
  air = 0;
  /** How far the gas tap is open, from 0 for no flame to 1 for a full one. */
  gas = 1;
  private readonly uniforms;
  private time = 0;
  private over: Vessel | number = Infinity;
  /** How fast the glass above climbs away from its lowest point, for every square metre. */
  private curve = 0;

  /** `radius` is that of the barrel, in metres. */
  constructor(radius = 0.0055, seed = 1) {
    const uniforms = {
      uTime: { value: 0 }, uAir: { value: NaN }, uGas: { value: NaN }, uSeed: { value: seed * 1.7 }, uLively: { value: 1 },
      uRadius: { value: radius }, uRoom: { value: new Vector3() }, uNoise: { value: noise() },
    };
    super(new CylinderGeometry(1, 1, 1, 24).translate(0, 0.5, 0),
      new ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: BackSide }));
    this.uniforms = uniforms;
    this.geometry.boundingSphere = new Sphere(new Vector3(0, (radius * TALL) / 2, 0), (radius * Math.hypot(TALL, SPREAD * 2)) / 2);
    // Behind glass and liquid, which then tint it.
    this.renderOrder = -1;
  }

  /** What it heats: a vessel, whose floor the flame licks while it is right above, or a level this many metres above the barrel. */
  get roof() { return this.over; }
  set roof(roof: Vessel | number) {
    this.over = roof;
    this.curve = 0;
    if (typeof roof === "number") return;
    const inside = new Inside(roof), near = Math.min(3 * this.uniforms.uRadius.value, 0.7 * inside.widest);
    this.curve = (inside.bottom(near) - inside.floor) / near ** 2;
  }

  // A flame stands up straight, however the burner is held.
  override updateMatrixWorld(force?: boolean) {
    super.updateMatrixWorld(force);
    const unit = at.setFromMatrixColumn(this.matrixWorld, 1).length();
    at.setFromMatrixPosition(this.matrixWorld);
    this.matrixWorld.makeScale(unit, unit, unit).setPosition(at);
  }

  protected step(dt: number) {
    const { uAir, uGas } = this.uniforms;
    this.time += dt;
    uAir.value += (this.air - uAir.value) * TURNS * dt;
    uGas.value += (this.gas - uGas.value) * TURNS * dt;
  }

  protected show(late: number) {
    const { uTime, uAir, uGas, uLively, uRadius: { value: radius }, uRoom } = this.uniforms, room = this.room() / radius;
    if (Number.isNaN(uAir.value)) {
      uAir.value = this.air;
      uGas.value = this.gas;
    }
    uTime.value = this.time + late;
    uLively.value = this.calm ? 0.35 : 1;
    const reach = MathUtils.lerp(REACH.yellow, REACH.blue, Math.min(1, 2 * uAir.value)), tall = TALL * MathUtils.lerp(0.2, 1, uGas.value);
    uRoom.value.set(room < tall ? SPREAD : reach, Math.min(room, tall), this.curve * radius);
    this.visible = this.gas > 0 || uGas.value > 0.02;
  }

  /** Metres from the barrel to what is above it. */
  private room() {
    const { roof } = this;
    if (typeof roof === "number") return roof;
    const unit = this.getWorldScale(at).y || 1;
    roof.getWorldPosition(at).sub(this.getWorldPosition(from)).divideScalar(unit);
    return at.y > 0 && Math.hypot(at.x, at.z) < SPREAD * this.uniforms.uRadius.value ? at.y : Infinity;
  }
}
