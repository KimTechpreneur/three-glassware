import { AdditiveBlending, Group, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from "three";
import { Shade } from "three-glassware";

/** What the lamp adds to the colour of a dark and of a light page, as the screen shows it. */
const DARK = new Vector3(0.26, 0.36, 0.35);
const LIGHT = new Vector3(0.06, 0.055, 0.055);

/** The bench: a pool of lamp light, and the shade of each item that stands in it. */
export class Bench extends Group {
  private readonly pool = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new ShaderMaterial({
    blending: AdditiveBlending,
    // Only then does it come after the wall.
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: { lamp: { value: DARK } },
    vertexShader: "varying vec2 at; varying vec4 seen; void main() { at = uv * 2.0 - 1.0; seen = gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `
      uniform vec3 lamp;
      varying vec2 at;
      varying vec4 seen;
      void main() {
        // The lamp points at the side where the light comes out of the glass.
        float far = dot(at, at), near = dot(at - vec2(0.12, -0.06), at - vec2(0.12, -0.06));
        // It ends before the edge of its view, where a cut would show.
        gl_FragColor = vec4(lamp * (0.45 * exp(-far * 3.5) + 0.55 * exp(-near * 22.0)) * smoothstep(1.0, 0.3, far) * smoothstep(0.0, 0.4, 1.0 - abs(seen.x / seen.w)) * smoothstep(0.0, 0.3, 1.0 + seen.y / seen.w), 1.0);
      }`,
  }));

  /** `size` is the width of the light in metres. */
  constructor(size: number, ...items: ConstructorParameters<typeof Shade>[0][]) {
    super();
    this.pool.scale.setScalar(size);
    this.pool.renderOrder = -2;
    this.add(this.pool, ...items.map((item) => new Shade(item)));
  }

  set dark(dark: boolean) {
    this.pool.material.uniforms.lamp.value = dark ? DARK : LIGHT;
  }

  override dispose() {
    this.pool.geometry.dispose();
    this.pool.material.dispose();
  }
}
