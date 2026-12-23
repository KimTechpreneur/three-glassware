import { MeshStandardMaterial, type IUniform, type MeshStandardMaterialParameters } from "three";

/** Drawn after the glass at the back and before the liquid, which then tints it and shines over it. */
export const IN_LIQUID = 0.5;

/** Code to put in front of `main`, and Three.js chunks to replace. */
interface Parts { head: string; [chunk: `#include <${string}>`]: string }

const patch = (code: string, { head, ...chunks }: Parts) =>
  Object.entries(chunks).reduce((all, [chunk, own]) => all.replace(chunk, own), code.replace("void main() {", `${head}\nvoid main() {`));

/** A standard material with its own shader parts, so that it takes the lights, environment and fog of the scene. */
export function shaded(name: string, uniforms: Record<string, IUniform>, look: MeshStandardMaterialParameters, vertex: Parts, fragment: Parts) {
  const material = new MeshStandardMaterial(look);
  material.customProgramCacheKey = () => `glassware-${name}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = patch(shader.vertexShader, vertex);
    shader.fragmentShader = patch(shader.fragmentShader, fragment);
  };
  return material;
}

/** GLSL that lights a haze: softly, round to its far side and without shine, which is also much cheaper than a solid. */
export const HAZE = /* glsl */ `
  #undef RE_IndirectSpecular
  #undef RE_Direct
  #define RE_Direct(from, position, face, eyeward, coat, material, sum) sum.directDiffuse += from.color * diffuseColor.rgb * (0.16 + 0.16 * dot(face, from.direction))
  // Something white shades itself, or it would vanish on a white ground.
  vec3 dulled(vec3 color) { return color * (1.0 - 0.5 * min(color.r, min(color.g, color.b))); }
`;

/** Older versions of Three.js add the light of the environment along with the shine, which a haze leaves out. */
export const HAZE_LIGHT = {
  "#include <lights_fragment_maps>": `
    #ifdef USE_ENVMAP
      irradiance += getIBLIrradiance(geometryNormal);
    #endif`,
};

/** GLSL for how much of a thin shell lies between two samples, from the distances to it there in thicknesses. Exact however thin the shell is. */
export const SHELL = /* glsl */ `
  float shell(float from, float to, float stride) {
    float change = to - from, still = tanh(0.5 * (from + to));
    return abs(change) < 0.02 ? stride * (1.0 - still * still) : stride * (tanh(to) - tanh(from)) / change;
  }`;
