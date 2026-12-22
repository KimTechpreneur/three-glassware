import {
  BackSide, CanvasTexture, Color, FrontSide, MeshStandardMaterial, SRGBColorSpace, Vector2, Vector3, type IUniform,
  type WebGLProgramParametersWithUniforms,
} from "three";

/** A see-through surface: the far wall is drawn first, then the near one over it. */
export interface Faces { front: MeshStandardMaterial; back: MeshStandardMaterial }

interface Look {
  color: string;
  /** Opacity seen square on, and at the edges. */
  centre: number;
  edge: number;
  /** How far the edges darken, as real glass does on a pale wall. */
  ink: number;
  roughness: number;
}

function seeThrough(look: Look, uniforms: Record<string, IUniform>, head: string, body: string, key: string): Faces {
  const all = { ...uniforms, uCentre: { value: look.centre }, uEdge: { value: look.edge }, uInk: { value: look.ink } };
  const compile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, all);
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", `uniform float uCentre, uEdge, uInk;\n${head}\nvoid main() {`)
      .replace("#include <opaque_fragment>", `
        float rim = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.2);
        diffuseColor.a = clamp(mix(uCentre, uEdge, rim) + dot(totalSpecular, vec3(0.3)), 0.0, 1.0);
        outgoingLight = mix(outgoingLight, vec3(0.13, 0.2, 0.38), rim * uInk);
        ${body}
        #include <opaque_fragment>`);
  };
  const face = (side: typeof FrontSide | typeof BackSide) => {
    const material = new MeshStandardMaterial({ color: look.color, roughness: look.roughness, transparent: true, depthWrite: false, side });
    material.onBeforeCompile = compile;
    material.customProgramCacheKey = () => key;
    return material;
  };
  const front = face(FrontSide), back = face(BackSide);
  back.color = front.color;
  return { front, back };
}

export const GLASS = seeThrough({ color: "#e6eeff", centre: 0.045, edge: 0.8, ink: 0.75, roughness: 0.05 }, {}, "", "", "glassware-glass");

/** Fills its shape up to a world height, so the surface stays flat however the vessel is tipped. */
export class Liquid {
  readonly faces: Faces;
  private readonly uniforms = {
    uLevel: { value: 1e6 }, uMiddle: { value: new Vector3() }, uUnit: { value: 1 }, uRipple: { value: new Vector2() },
  };

  /** `ink` darkens the edges, which is what makes a colourless liquid visible. */
  constructor(ink: number) {
    this.faces = seeThrough({ color: "#f4f7fc", centre: 0.34, edge: 0.8, ink, roughness: 0.1 }, this.uniforms, `
      uniform float uLevel, uUnit;
      uniform vec2 uRipple;
      uniform vec3 uMiddle;`, `
        vec3 at = cameraPosition - vViewPosition * mat3(viewMatrix);
        if (at.y > uLevel) discard;
        #ifndef FLIP_SIDED
          // The dark line where the surface meets the glass.
          float line = 1.0 - smoothstep(0.001, 0.0024, (uLevel - at.y) / uUnit);
          outgoingLight = mix(outgoingLight, vec3(0.13, 0.2, 0.38), line * 0.8);
          diffuseColor.a = max(diffuseColor.a, line * 0.75);
        #else
          // Seen from above, the inside of the far wall stands in for the surface.
          if (cameraPosition.y < uLevel) discard;
          vec3 ray = normalize(at - cameraPosition), surface = cameraPosition + ray * ((uLevel - cameraPosition.y) / ray.y);
          float wave = length(surface.xz - uMiddle.xz) / uUnit - uRipple.x;
          float ring = exp(-wave * wave * 90000.0) * uRipple.y;
          outgoingLight = diffuseColor.rgb * 0.94 + ring * 0.5;
          diffuseColor.a = 0.3 + ring * 0.4;
        #endif
        // Coloured liquid is cloudier than water.
        diffuseColor.a = mix(diffuseColor.a, 0.85, clamp((0.9 - min(diffuse.r, min(diffuse.g, diffuse.b))) * 4.0, 0.0, 1.0));`, "glassware-liquid");
  }

  get color(): Color { return this.faces.front.color; }

  /** Sets the surface at world height `level`, round the point `middle`. `unit` is the world size of a metre. */
  settle(level: number, middle: Vector3, unit: number) {
    this.uniforms.uLevel.value = level;
    this.uniforms.uMiddle.value.copy(middle);
    this.uniforms.uUnit.value = unit;
  }

  /** Draws a ring on the surface, `radius` metres from the middle. */
  ripple(radius: number, strength: number) {
    this.uniforms.uRipple.value.set(radius, strength);
  }
}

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
