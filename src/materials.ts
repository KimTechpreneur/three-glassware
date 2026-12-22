import {
  CanvasTexture, DoubleSide, FrontSide, MeshStandardMaterial, SRGBColorSpace, type Vector2, type WebGLProgramParametersWithUniforms,
} from "three";
import { ENVIRONMENT } from "./light.ts";

export { Liquid } from "./liquid.ts";

/** A see-through thing takes two goes: `back` is drawn first, then `front` over it. */
export interface Faces {
  front: MeshStandardMaterial;
  back: MeshStandardMaterial;
  /** Liquid follows light through its own shape, so it is told the outline and may change it. */
  fit?(outline: Vector2[]): Vector2[];
}

const compile = (shader: WebGLProgramParametersWithUniforms) => {
  shader.vertexShader = shader.vertexShader
    .replace("void main() {", "varying float vOuter;\nvoid main() {\nvOuter = dot(position.xz, normal.xz);");
  shader.fragmentShader = shader.fragmentShader
    .replace("void main() {", `varying float vOuter;
      ${ENVIRONMENT}
      void main() {
        // The outside that faces you belongs over the liquid, and every other part under it.
        #ifdef DOUBLE_SIDED
          if (gl_FrontFacing && vOuter > 0.0) discard;
        #else
          if (vOuter <= 0.0) discard;
        #endif`)
    .replace("#include <opaque_fragment>", `
      // Clear in the middle. The edges bend light in from the side, and that is what draws the outline.
      vec3 sight = isOrthographic ? vec3(0.0, 0.0, -1.0) : -normalize(vViewPosition);
      float bend = 0.8 * pow(1.0 - abs(dot(sight, normal)), 4.0);
      vec3 side = bend > 0.004 ? environment(normalize(sight + normal * 0.7), 0.1) * vec3(0.3, 0.38, 0.42) : vec3(0.0);
      diffuseColor.a = min(1.0, bend + dot(totalSpecular, vec3(0.4)));
      outgoingLight = (totalSpecular + bend * side) / max(diffuseColor.a, 1e-4);
      #include <opaque_fragment>`);
};

function glassFace(side: typeof FrontSide | typeof DoubleSide) {
  const material = new MeshStandardMaterial({ color: "black", roughness: 0.02, transparent: true, depthWrite: false, side, forceSinglePass: true });
  material.onBeforeCompile = compile;
  material.customProgramCacheKey = () => "glassware-glass";
  return material;
}

export const GLASS: Faces = { front: glassFace(FrontSide), back: glassFace(DoubleSide) };

export const RUBBER = new MeshStandardMaterial({ color: "#232c4a", roughness: 0.6 });
export const RED = new MeshStandardMaterial({ color: "#b3382f", roughness: 0.45 });
export const WHITE = new MeshStandardMaterial({ color: "#f4f6fb", roughness: 0.25 });

export function drawn(width: number, height: number, draw: (g: CanvasRenderingContext2D) => void) {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  draw(canvas.getContext("2d")!);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
