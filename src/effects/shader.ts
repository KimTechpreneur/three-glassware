import { MeshStandardMaterial, type IUniform, type MeshStandardMaterialParameters } from "three";

/** Drawn between the liquid and the glass in front. Drawn earlier, the light that the liquid bends would hide it. */
export const IN_LIQUID = 1.5;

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
  vec3 dulled(vec3 color) { return color * (1.0 - 0.38 * min(color.r, min(color.g, color.b))); }
`;
