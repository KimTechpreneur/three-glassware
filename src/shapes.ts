import { LatheGeometry, Mesh, Vector2, Vector3, type BufferGeometry, type Material } from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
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

function lathe(profile: Profile, sides: number) {
  const shape = new LatheGeometry(profile.map(([r, h]) => new Vector2(r, h)), sides), { normal } = shape.attributes;
  // All sides meet on the axis, and a tip looks pinched unless they agree there.
  for (let i = 0; i < normal.count; i++) if (profile[i % profile.length][0] < 1e-9) normal.setXYZ(i, 0, Math.sign(normal.getY(i)), 0);
  return shape;
}

const roundEnough = (profile: Profile) => stepsFor(Math.max(...profile.map(([r]) => r)));

/** Turns an outline round the y axis, with as many sides as its size needs. The same outline gives the same shape. */
export const turned = (profile: Profile, sides = roundEnough(profile)) => once(profile, sides, () => lathe(profile, sides));

/** Turns an outline and then moves its points, for glass that is not quite round. `way` stands for the move when shapes are shared. */
export function reshaped(profile: Profile, move: (point: Vector3) => void, way: unknown = move) {
  return once(profile, way, () => {
    // Without these, the two ends of the turned shape join into one smooth surface.
    const round = lathe(profile, Math.max(96, roundEnough(profile))).deleteAttribute("uv").deleteAttribute("normal");
    const whole = mergeVertices(round, 1e-7), points = whole.getAttribute("position"), point = new Vector3();
    for (let i = 0; i < points.count; i++) {
      move(point.fromBufferAttribute(points, i));
      points.setXYZ(i, point.x, point.y, point.z);
    }
    whole.computeVertexNormals();
    return whole;
  });
}

/** Turns an outline whose part beyond `round` metres from the axis becomes a hexagon with soft corners, `flat` metres wide to each side. */
export const sixSided = (profile: Profile, round: number, flat: number) => reshaped(profile, (point) => {
  const turn = Math.atan2(point.z, point.x), out = Math.max(0, (Math.hypot(point.x, point.z) - round) / (flat - round));
  const sides = [0, 1, 2].reduce((sum, i) => sum + Math.abs(Math.cos(turn - (i * Math.PI) / 3)) ** 14, 0), stretch = 1 + (sides ** (-1 / 14) - 1) * out;
  point.x *= stretch;
  point.z *= stretch;
});

/** Turns an outline whose lowest points are cut at a slant below that, with the tip along -x. */
export const slanted = (profile: Profile, slope = 0.58) => {
  const end = Math.min(...profile.map(([, y]) => y)), reach = Math.max(...profile.filter(([, y]) => y === end).map(([r]) => r));
  return reshaped(profile, (point) => { if (point.y < end + 1e-6) point.y -= (reach - point.x) * slope; });
};

export function seeThroughMesh(shape: BufferGeometry, { front, back, fit }: Faces) {
  if (fit && shape instanceof LatheGeometry) shape = new LatheGeometry(fit(shape.parameters.points), 64);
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
  const shapes = parts.map((part) => {
    part.updateMatrix();
    return part.geometry.clone().applyMatrix4(part.matrix);
  });
  return new Mesh(mergeGeometries(shapes), parts[0].material);
}
