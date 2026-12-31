import {
  CustomBlending, DstColorFactor, OneFactor, OneMinusSrcAlphaFactor, type Material, type Scene, type WebGLRenderer,
} from "three";

/** GLSL that looks up the light arriving from a direction in view space, whatever the Three.js version. */
export const ENVIRONMENT = /* glsl */ `
  vec3 environment(vec3 way, float blur) {
    #ifdef USE_ENVMAP
      return getIBLRadiance(way, way, blur);
    #else
      return vec3(0.6);
    #endif
  }`;

/** GLSL that multiplies what is behind by `gl_FragColor.rgb`, from 0 to 2 for each colour. Its material needs `tints`. */
export const TINT = /* glsl */ `
  #include <colorspace_fragment>
  float kept = min(1.0, min(gl_FragColor.r, min(gl_FragColor.g, gl_FragColor.b)));
  gl_FragColor = vec4(gl_FragColor.rgb - kept, 1.0 - kept);`;

/** Sets a material up for `TINT`, and calls `prepare` before each time it is drawn. */
export function tints(material: Material, prepare?: (renderer: WebGLRenderer, scene: Scene) => void) {
  Object.assign(material, {
    transparent: true, depthWrite: false, blending: CustomBlending, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: OneFactor,
  });
  material.onBeforeRender = (renderer: WebGLRenderer, scene: Scene) => {
    // The page behind a see-through canvas cannot be multiplied, so there the liquid looks lit from behind.
    material.blendSrc = renderer.getClearAlpha() < 1 && !scene.background ? OneFactor : DstColorFactor;
    prepare?.(renderer, scene);
  };
}
