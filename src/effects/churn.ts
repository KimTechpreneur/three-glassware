import { DoubleSide, Mesh, RingGeometry, Vector4, type IUniform, type Vector3 } from "three";
import { INSIDE, IN_FRONT, LAID } from "./inside.ts";
import { CLOUD, IN_LIQUID, ROOM, shaded } from "./shader.ts";

const HEAVES = 20;
/** How long the water takes to calm down after a burst, in seconds. */
const LASTS = 0.6;

const look = (uniforms: Record<string, IUniform>) => shaded("churn", uniforms, { metalness: 1, roughness: 0.1, transparent: true, depthWrite: false, side: DoubleSide }, {
  head: `${INSIDE}${LAID}
    uniform vec4 uHeaves[${HEAVES}];
    varying vec3 vSlope;
    // Each burst lifts the water, then sends a short wave out. Many together never pile up into peaks.
    float swell(vec2 at) {
      float height = 0.0;
      for (int i = 0; i < ${HEAVES}; i++) {
        vec4 heave = uHeaves[i];
        float age = heave.z, size = heave.w, off = distance(at, heave.xy) - 0.2 * age;
        height += size * exp(-age * 7.0) * exp(-off * off / (size * size * 9.0)) * cos(off * 1.1 / max(size, 1e-4)) * smoothstep(0.0, 0.04, age);
      }
      return 0.0026 * height / (0.0026 + abs(height));
    }`,
  "#include <project_vertex>": `
    vec3 inner = laid(position.xy, uUp, uSurface);
    float calm = 1.0 - smoothstep(0.85, 1.0, length(position.xy)), step = 0.0004;
    float height = swell(inner.xz) * calm;
    vSlope = mat3(modelViewMatrix) * (uUp - vec3(swell(inner.xz + vec2(step, 0.0)) * calm - height, 0.0, swell(inner.xz + vec2(0.0, step)) * calm - height) / step);
    inner += uUp * height;
    vec4 mvPosition = modelViewMatrix * vec4(inner, 1.0);
    vec3 eyeward = isPerspectiveMatrix(projectionMatrix) ? -normalize(mvPosition.xyz) : vec3(0.0, 0.0, 1.0);
    eyeward = normalize(eyeward * mat3(modelViewMatrix));
    gl_Position = projectionMatrix * mvPosition;
    ${IN_FRONT}`,
}, {
  head: `${CLOUD}${ROOM}
    varying vec3 vSlope;`,
  "#include <normal_fragment_begin>": `
    vec3 ray = isOrthographic ? vec3(0.0, 0.0, -1.0) : -normalize(vViewPosition), normal = normalize(vSlope);
    normal *= -sign(dot(normal, ray));
    vec3 nonPerturbedNormal = normal;`,
  "#include <opaque_fragment>": `
    vec3 level = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
    float mirror = 0.02 + 0.98 * pow(1.0 - clamp(dot(normal, -ray), 0.0, 1.0), 5.0), moved = smoothstep(0.0, 0.35, 1.0 - abs(dot(normal, level)));
    float bent = moved * mix(0.3, 0.7, cloudOf(uTint));
    diffuseColor.a = min(1.0, (mirror + bent) * smoothstep(0.0, 0.02, moved));
    outgoingLight = (roomAt(reflect(ray, normal)) * mirror + roomAt(refract(ray, normal, 0.75)) * sqrt(uTint) * bent) / (mirror + bent) + reflectedLight.directSpecular;
    #include <opaque_fragment>`,
});

/** The broken surface of a rolling boil. */
export class Churn extends Mesh {
  private readonly heaves = Array.from({ length: HEAVES }, () => new Vector4(0, 0, LASTS, 0));
  private next = 0;

  constructor(uniforms: Record<string, IUniform>) {
    super(new RingGeometry(0, 1, 64, 24), look(uniforms));
    uniforms.uHeaves = { value: this.heaves };
    this.renderOrder = IN_LIQUID;
    this.frustumCulled = this.visible = false;
  }

  /** Starts a wave where a bubble of this radius burst. */
  heave({ x, z }: Vector3, radius: number) {
    this.heaves[this.next++ % HEAVES].set(x, z, 0, radius * 1.1);
  }

  step(dt: number) {
    this.visible = false;
    for (const heave of this.heaves) {
      heave.z = Math.min(LASTS, heave.z + dt);
      if (heave.z < LASTS) this.visible = true;
    }
  }

  override raycast() {}

  override dispose() {
    this.geometry.dispose();
    (this.material as ReturnType<typeof look>).dispose();
  }
}
