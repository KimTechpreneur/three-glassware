import type { IUniform, Matrix4 } from "three";

/** Half the width of a shade before it is scaled. For a vessel that is in radii. */
export const REACH = 4;
/** Slope of the lamp: how far light travels along the bench for each step down. */
export const SLANT = 1.05;
/** The way that the lamp's light goes along the bench, as x and z. */
export const WAY = [0.86, 0.51] as const;

/** How much of its strength a shade keeps when an item is held this many metres above it. */
export const nearness = (height: number) => Math.exp(-Math.max(0, height) / 0.05);

/** What differs between the shades of things: how the light is worked out, and where the shade lies. */
export interface Cast {
  uniforms: Record<string, IUniform>;
  /** GLSL that sets `shade`, which multiplies the bench. */
  code: string;
  /** Puts the shade in place for this frame. It is given the height of the bench. */
  place(world: Matrix4, bench: number): void;
}
