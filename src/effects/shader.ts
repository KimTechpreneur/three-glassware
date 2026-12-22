import { MeshStandardMaterial, type IUniform, type MeshStandardMaterialParameters } from "three";

/** Drawn after the liquid and before the glass in front of it. */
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

/** GLSL for the light that arrives from a direction, in view space. */
export const ROOM = /* glsl */ `
  vec3 roomAt(vec3 way) {
    #ifdef USE_ENVMAP
      return getIBLRadiance(way, way, 0.0);
    #else
      return vec3(0.5);
    #endif
  }`;

/** GLSL for how much a coloured liquid hides, from 0 for water. */
export const CLOUD = /* glsl */ `
  uniform vec3 uTint;
  float cloudOf(vec3 tint) { return clamp((0.9 - min(tint.r, min(tint.g, tint.b))) * 4.0, 0.0, 1.0); }`;

/** GLSL that lights a haze: softly, round to its far side and without shine, which is also much cheaper than a solid. */
export const HAZE = /* glsl */ `
  #undef RE_IndirectSpecular
  #undef RE_Direct
  #define RE_Direct(from, position, face, eyeward, coat, material, sum) sum.directDiffuse += from.color * diffuseColor.rgb * (0.16 + 0.16 * dot(face, from.direction))
`;
