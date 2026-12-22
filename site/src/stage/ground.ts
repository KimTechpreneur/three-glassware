import { Mesh, PlaneGeometry, ShaderMaterial } from "three";
import type { Vessel } from "three-glassware";

/** The patch of bench under a vessel: a soft shadow with the light that its liquid lets through. */
export class Ground extends Mesh<PlaneGeometry, ShaderMaterial> {
  constructor(vessel: Vessel, radius: number) {
    super(new PlaneGeometry(radius * 8, radius * 8), new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      uniforms: { color: { value: vessel.color }, share: { value: 0 } },
      vertexShader: "varying vec2 at; void main() { at = (uv - 0.5) * 8.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `
        uniform vec3 color;
        uniform float share;
        varying vec2 at;
        void main() {
          float shade = 0.42 * exp(-dot(at, at) * 0.75) * smoothstep(4.0, 2.0, length(at));
          vec2 through = at - vec2(0.55, 0.0);
          float light = share * 0.55 * exp(-dot(through, through) * 0.9) * smoothstep(2.4, 1.0, length(at));
          float alpha = shade + light * (1.0 - shade);
          gl_FragColor = vec4(color * light / max(alpha, 0.001), alpha);
          #include <colorspace_fragment>
        }`,
    }));
    this.rotation.x = -Math.PI / 2;
    this.renderOrder = -1;
    this.onBeforeRender = () => { this.material.uniforms.share.value = Math.min(1, (vessel.volume / vessel.capacity) * 2); };
  }

  override dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}
