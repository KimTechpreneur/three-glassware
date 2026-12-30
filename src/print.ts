import { BackSide, BufferGeometry, Float32BufferAttribute, FrontSide, MeshStandardMaterial, type Color, type WebGLProgramParametersWithUniforms } from "three";
import { font, REACH, SHEET, typeset } from "./font.ts";
import { Liquid, SIGHT } from "./liquid.ts";
import { outerRadius, stepsFor, type Blown } from "./outline.ts";
import { printMesh } from "./shapes.ts";
import { levelOf } from "./volume.ts";

/** Thickness of a mark, and of the lines on a scale. ISO 385 allows 0.3 mm on a burette and ISO 4788 allows 0.4 mm on a 100 mL cylinder. */
const LINE = 0.0004;
const FINE = 0.0003;
/** How far a letter's stroke reaches from its middle, in capital heights. */
const PEN = 0.066;
/** Bare edge round a line, for its soft outline. */
const MARGIN = 0.0004;
/** Ink stands off the glass, so that the two never share a surface. */
const LIFT = 0.00006;

/** Width of a beaker's marks and of a scale's short lines, in radians. */
const MARK = 0.36;
const SHORT = Math.PI * 0.24;
/** A long line leaves a gap of 8 % at the left, where it hides nothing. */
const RING = Math.PI * 1.84;
const RING_TURN = Math.PI / 2;
/** After how many steps a scale has a long and a medium line, by the first digit of its step. */
const PATTERN = { 1: [10, 5], 2: [5, 5], 5: [10, 2] };

/** A patch of ink on the glass. `angle` runs round it from the front to the right. The four numbers of `ink` are for the shader. */
interface Stamp { angle: number; y: number; spread: number; height: number; ink(x: number, y: number): [number, number, number, number] }

/** Ink with a thin outline in the opposite tone, so that it stays readable on any ground. In front of `liquid` the two change places where that reads better. */
export function inked(shape: BufferGeometry, color: Color, liquid = new Liquid()) {
  const compile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, liquid.surface, { uFont: { value: font() } });
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", `
        attribute vec4 ink;
        varying vec4 vInk;
        ${SIGHT.given}${SIGHT.passed}
        void main() {
          vInk = ink;`)
      .replace("#include <begin_vertex>", `
          #include <begin_vertex>
          ${SIGHT.found}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", `
        uniform sampler2D uFont;
        uniform vec3 uLiquid;
        uniform float uWidth;
        varying vec4 vInk;
        ${SIGHT.passed}
        float bright(vec3 color) { return dot(color, vec3(0.2126, 0.7152, 0.0722)) + 0.05; }
        // Share of a pixel that a stroke covers, so that thin lines fade with distance instead of flickering.
        float stroke(float off, float reach, float pixel) {
          return clamp((reach - off) / pixel + 0.5, 0.0, 1.0) - clamp((-reach - off) / pixel + 0.5, 0.0, 1.0);
        }
        void main() {`)
      .replace("#include <opaque_fragment>", `
        // Letters have a size in z and a place on the sheet in xy. Lines have no size, and y is the distance from their middle.
        float letter = step(1e-6, vInk.z);
        vec2 metres = mix(vec2(0.0, 1.0), vec2(${SHEET[0].toFixed(3)}, ${SHEET[1].toFixed(3)}) * vInk.z, letter);
        float pixel = max(length(dFdx(vInk.xy) * metres), length(dFdy(vInk.xy) * metres));
        float off = mix(abs(vInk.y), (1.0 - texture2D(uFont, vInk.xy).r) * ${REACH.toFixed(3)} * vInk.z, letter);
        float inked = stroke(off, vInk.w, pixel), edge = 0.5 * stroke(off, vInk.w + 0.00016, max(pixel, 0.0001)) * (1.0 - inked);
        diffuseColor.a = inked + edge;
        if (diffuseColor.a < 0.004) discard;
        vec3 outline = mix(vec3(0.9), vec3(0.01, 0.015, 0.04), step(0.4, bright(diffuse)));
        // The stretch of the line of sight that is in the liquid behind the ink, as if the glass were a pipe with a floor.
        vec3 way = normalize(vRay);
        float above = dot(vSurface.xyz, vAt) - vSurface.w, down = -dot(vSurface.xyz, way), meets = above / down;
        float far = -2.0 * dot(vAt.xz, way.xz) / max(dot(way.xz, way.xz), 1e-6), near = above < 0.0 ? 0.0 : down > 0.0 ? meets : far;
        if (above > 0.0 && way.y < 0.0) far = min(far, -vAt.y / way.y);
        if (above < 0.0 && down < 0.0) far = min(far, meets);
        // The walls throw light back through the liquid, and a surface that one looks along mostly mirrors the room.
        float behind = min(2.5 * max(far - near, 0.0) / uWidth, 1.0) * (above < 0.0 ? 1.0 : min(3.0 * down, 1.0)), ground = bright(pow(max(uLiquid, vec3(0.002)), vec3(behind)));
        // The outline becomes the ink where it stands out from that at least half as well again.
        bool swap = behind > 0.0 && abs(log(bright(outline) / ground)) > abs(log(bright(diffuse) / ground)) + 0.4;
        outgoingLight = mix(outline, outgoingLight, (swap ? edge : inked) / diffuseColor.a);
        #include <opaque_fragment>`);
  };
  const face = (side: typeof FrontSide | typeof BackSide) => {
    const material = new MeshStandardMaterial({ roughness: 0.7, transparent: true, depthWrite: false, side });
    material.color = color;
    material.onBeforeCompile = compile;
    material.customProgramCacheKey = () => "glassware-print";
    // All ink shares the sheet of letters, and three.js uploads it again if something still needs it.
    material.addEventListener("dispose", () => font().dispose());
    return material;
  };
  return printMesh(shape, { front: face(FrontSide), back: face(BackSide) });
}

/** Collects lines and lettering for the outside of round glass, and turns them into one shape. Heights are in metres. */
export class Print {
  private readonly glass: Blown;
  private readonly stamps: Stamp[] = [];

  constructor(glass: Blown) {
    this.glass = glass;
  }

  /** A level line, `spread` radians long and centred `angle` radians to the right of the front. */
  line(y: number, spread: number, angle = 0, thick = LINE) {
    const height = thick + 2 * MARGIN;
    this.stamps.push({ angle: angle - spread / 2, y: y - height / 2, spread, height, ink: (_, up) => [0, (up - 0.5) * height, 0, thick / 2] });
    return this;
  }

  /** Words with capitals `size` tall that stand on `y`, centred on `angle`, or starting there when `start` is given. */
  text(words: string, y: number, size: number, angle = 0, start = false) {
    const { letters, width } = typeset(words), round = size / outerRadius(this.glass.wall, y + size / 2), from = angle - (start ? 0 : (width * round) / 2);
    for (const { x, y: low, width: across, height, uv: [u0, v0, u1, v1] } of letters) {
      this.stamps.push({
        angle: from + x * round, y: y + low * size, spread: across * round, height: height * size,
        ink: (right, up) => [u0 + (u1 - u0) * right, v0 + (v1 - v0) * up, size, PEN * size],
      });
    }
    return this;
  }

  /** Height at which a volume settles. */
  readonly level = (volume: number) => levelOf(this.glass.inside, volume);

  /** A line every `step` up to `most`, with its number beside it, as on beakers. */
  marks(step: number, most: number, size: number) {
    for (let volume = step; volume <= most; volume += step) {
      const y = this.level(volume);
      this.line(y, MARK).text(String(volume), y - size / 2, size, MARK / 2 + 0.05, true);
    }
    return this;
  }

  /** An ISO 384 scale with a line every `step`. Each long line has its number, and goes almost all the way round. */
  scale(step: number, from: number, to: number, heightOf: (value: number) => number) {
    const [long, medium] = PATTERN[Number(step.toExponential()[0]) as keyof typeof PATTERN];
    const room = Math.abs(heightOf(to) - heightOf(to - medium * step)), size = Math.min(0.75 * room, 0.34 * outerRadius(this.glass.wall, heightOf(to)));
    for (let i = Math.round(from / step); i <= Math.round(to / step); i++) {
      const y = heightOf(i * step);
      if (i % long) this.line(y, i % medium ? SHORT : SHORT * 1.5, 0, FINE);
      else this.line(y, RING, RING_TURN, FINE).text(String(Math.round(i * step)), y + size * 0.16, size, SHORT / 2 + 0.07, true);
    }
    return this;
  }

  /** Everything collected so far, for `inked`. */
  shape() {
    const position: number[] = [], normal: number[] = [], ink4: number[] = [], index: number[] = [], out = (y: number) => outerRadius(this.glass.wall, y) + LIFT;
    for (const { angle, y, spread, height, ink } of this.stamps) {
      const low = out(y), middle = out(y + height / 2), high = out(y + height), columns = stepsFor(middle, spread, LIFT);
      const rows = Math.max(1, Math.ceil(Math.sqrt((2 * Math.abs(middle - (low + high) / 2)) / LIFT))), first = position.length / 3;
      for (let i = 0; i <= columns; i++) for (let j = 0; j <= rows; j++) {
        const turn = angle + (spread * i) / columns, sin = Math.sin(turn), cos = Math.cos(turn), up = j / rows, radius = out(y + height * up), at = first + i * (rows + 1) + j;
        position.push(radius * sin, y + height * up, radius * cos);
        normal.push(sin, (low - high) / height, cos);
        ink4.push(...ink(i / columns, up));
        if (i < columns && j < rows) index.push(at, at + rows + 1, at + 1, at + rows + 1, at + rows + 2, at + 1);
      }
    }
    const shape = new BufferGeometry().setIndex(index);
    shape.setAttribute("position", new Float32BufferAttribute(position, 3));
    shape.setAttribute("normal", new Float32BufferAttribute(normal, 3));
    shape.setAttribute("ink", new Float32BufferAttribute(ink4, 4));
    return shape;
  }
}
