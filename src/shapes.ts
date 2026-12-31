import { LatheGeometry, Mesh, Vector2, Vector3, type BufferGeometry, type Material, type MeshStandardMaterial } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { GLASS, type Faces } from "./materials.ts";
import { outline, stepsFor, type Corner } from "./outline.ts";
import type { Profile } from "./volume.ts";

/** What is further inside is drawn first. */
const ORDER = { farGlass: 0, liquid: 1, nearGlass: 2, print: 3 };

/** Shapes by outline and by how they were made from it. Freeing one only frees the graphics chip, and what still uses it uploads it again. */
const made = new WeakMap<Profile, Map<unknown, BufferGeometry>>();

function once<Shape extends BufferGeometry>(profile: Profile, way: unknown, make: () => Shape) {
  const shapes = made.get(profile) ?? new Map<unknown, BufferGeometry>(), shape = (shapes.get(way) as Shape | undefined) ?? make();
  made.set(profile, shapes.set(way, shape));
  return shape;
}

/** The end of the straight run that leaves point `i`. Long runs outweigh short ones, so a wall reflects straight up to where a curve begins. */
function straightOn(profile: Profile, i: number, step: 1 | -1) {
  const [x, y] = profile[i];
  let end = profile[i + step] ?? profile[i];
  for (let j = i + 2 * step; profile[j]; j += step) {
    const [x1, y1] = end, [x2, y2] = profile[j];
    if (Math.abs((x1 - x) * (y2 - y) - (y1 - y) * (x2 - x)) > 1e-4 * Math.hypot(x1 - x, y1 - y) * Math.hypot(x2 - x, y2 - y)) break;
    end = profile[j];
  }
  return end;
}

function lathe(profile: Profile, sides: number) {
  const shape = new LatheGeometry(profile.map(([r, h]) => new Vector2(r, h)), sides), { normal } = shape.attributes;
  const ways = profile.map(([r], i) => {
    const [r0, h0] = straightOn(profile, i, -1), [r1, h1] = straightOn(profile, i, 1);
    // All sides meet on the axis, and a tip looks pinched unless they agree there.
    return r < 1e-9 ? new Vector2(0, Math.sign(r0 - r1)) : new Vector2(h1 - h0, r0 - r1).normalize();
  });
  for (let i = 0; i < normal.count; i++) {
    const { x, y } = ways[i % profile.length], turn = (Math.floor(i / profile.length) / sides) * Math.PI * 2;
    normal.setXYZ(i, x * Math.sin(turn), y, x * Math.cos(turn));
  }
  return shape;
}

const roundEnough = (profile: Profile) => stepsFor(Math.max(...profile.map(([r]) => r)));

/** Turns an outline round the y axis, with as many sides as its size needs. The same outline gives the same shape. */
export const turned = (profile: Profile, sides = roundEnough(profile)) => once(profile, sides, () => lathe(profile, sides));

/** Turns an outline and then moves its points, for glass that is not quite round. `way` stands for the move when shapes are shared. */
export function reshaped(profile: Profile, move: (point: Vector3) => void, way: unknown = move) {
  return once(profile, way, () => {
    const shape = lathe(profile, Math.max(96, roundEnough(profile))), { position, normal } = shape.attributes;
    const from = new Vector3(), at = new Vector3(), out = new Vector3(), across = new Vector3(), along = new Vector3();
    for (let i = 0; i < position.count; i++) {
      out.fromBufferAttribute(normal, i);
      move(at.copy(from.fromBufferAttribute(position, i)));
      across.set(-from.z, 0, from.x).normalize();
      if (!across.lengthSq()) across.set(1, 0, 0);
      along.crossVectors(out, across);
      // Two tiny steps along the surface, moved as well, show which way it faces now.
      for (const step of [across, along]) {
        move(step.multiplyScalar(1e-6).add(from));
        step.sub(at);
      }
      out.crossVectors(across, along).normalize();
      position.setXYZ(i, at.x, at.y, at.z);
      normal.setXYZ(i, out.x, out.y, out.z);
    }
    // Drawn hoop by hoop, so that a lip lies over the wall behind it on all sides alike.
    const index = shape.index!, cells = Array.from(index.array), hoops = profile.length - 1, sides = cells.length / 6 / hoops;
    cells.forEach((_, i) => {
      const cell = Math.floor(i / 6);
      index.setX(i, cells[((cell % sides) * hoops + Math.floor(cell / sides)) * 6 + (i % 6)]);
    });
    return shape;
  });
}

/** Turns an outline whose part beyond `round` metres from the axis becomes a hexagon with soft corners, `flat` metres wide to each side. */
export const sixSided = (profile: Profile, round: number, flat: number) => reshaped(profile, (point) => {
  const turn = Math.atan2(point.z, point.x), out = Math.max(0, (Math.hypot(point.x, point.z) - round) / (flat - round));
  const sides = [0, 1, 2].reduce((sum, i) => sum + Math.abs(Math.cos(turn - (i * Math.PI) / 3)) ** 14, 0), stretch = 1 + (sides ** (-1 / 14) - 1) * out;
  point.x *= stretch;
  point.z *= stretch;
});

/** Turns an outline whose lower end is cut at a slant below that, with the tip along -x. */
export const slanted = (profile: Profile, slope = 0.58) => {
  const end = Math.min(...profile.map(([, y]) => y)), reach = Math.max(...profile.filter(([, y]) => y === end).map(([r]) => r));
  return reshaped(profile, (point) => { point.y -= (reach - point.x) * slope * Math.max(0, 1 - (point.y - end) / 0.0002); });
};

export function seeThroughMesh(shape: BufferGeometry, { front, back, fit, move }: Faces) {
  if (fit && shape instanceof LatheGeometry) {
    const line = fit(shape.parameters.points);
    shape = move ? reshaped(line, move) : lathe(line, 64);
  }
  const far = new Mesh(shape, back), near = new Mesh(shape, front);
  far.renderOrder = fit ? ORDER.liquid : ORDER.farGlass;
  near.renderOrder = fit ? ORDER.liquid : ORDER.nearGlass;
  far.add(near);
  return far;
}

/** Ink lies outside the glass, so the far side of it is drawn first of all and the near side last. */
export function printMesh(shape: BufferGeometry, { front, back }: Faces) {
  const far = new Mesh(shape, back), near = new Mesh(shape, front);
  far.renderOrder = ORDER.farGlass;
  near.renderOrder = ORDER.print;
  far.add(near);
  return far;
}

export const glass = (profile: Profile) => seeThroughMesh(turned(profile), GLASS);

/** A solid part turned from its corners, such as a stopper or a nut. */
export const solid = (corners: readonly Corner[], material: Material) => new Mesh(turned(outline(corners)), material);

/** Joins parts of one material into a single mesh, which is quicker to draw. */
export function fused(...parts: Mesh[]) {
  const { material } = parts[0], shapes = parts.map((part) => {
    part.updateMatrix();
    const shape = part.geometry.clone().applyMatrix4(part.matrix);
    // Places on a texture, which plain materials have no use for and not every shape has.
    return (material as MeshStandardMaterial).map ? shape : shape.deleteAttribute("uv");
  });
  return new Mesh(mergeGeometries(shapes), material);
}
