import { ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, Path, PlaneGeometry, Shape, Vector2, type Material } from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { WHITE } from "../materials.ts";
import { outline, stepsFor, type Corner } from "../outline.ts";
import { turned } from "../shapes.ts";

export const STEEL = new MeshStandardMaterial({ color: "#abb0b9", metalness: 1, roughness: 0.18 });
export const IRON = new MeshStandardMaterial({ color: "#48525f", metalness: 0.3, roughness: 0.48 });
export const BRASS = new MeshStandardMaterial({ color: "#cdb27a", metalness: 1, roughness: 0.32 });
export const BLACK = new MeshStandardMaterial({ color: "#22262d", roughness: 0.5 });
export const CORK = new MeshStandardMaterial({ color: "#a07f5c", roughness: 0.95 });

/** How far, in metres, a side may stray from the true curve. Gear is seen from further away than glass, and it does not bend light. */
const ROUGH = 0.0001;
const rough = (corners: readonly Corner[]) => outline(corners, ROUGH, Math.PI / 4);

/** A part turned from its corners. */
export function spun(corners: readonly Corner[], material: Material) {
  const profile = rough(corners);
  return new Mesh(turned(profile, stepsFor(Math.max(...profile.map(([r]) => r)), Math.PI * 2, ROUGH)), material);
}

/** A flat mark, printed on something that lies on the bench. */
export const printed = (width: number, long: number, material: Material) => new Mesh(new PlaneGeometry(width, long).rotateX(-Math.PI / 2), material);

/**
 * A sheet `tall` metres thick that lies on the bench, with soft edges. The shape is seen from above, with its y axis pointing back.
 * Its corners have to be rounder than `edge`, or three.js fills the holes.
 */
export function cut(shape: Shape, tall: number, material: Material, edge = 0.0007) {
  const sheet = new ExtrudeGeometry(shape, {
    depth: tall - 2 * edge, bevelThickness: edge, bevelSize: edge, bevelOffset: -edge, bevelSegments: Math.ceil(edge / 0.001), curveSegments: 12,
  }).rotateX(-Math.PI / 2).translate(0, edge, 0);
  // Joined points take their direction from the largest face, so flat faces look flat right up to the soft edge.
  const whole = mergeVertices(sheet.deleteAttribute("uv").deleteAttribute("normal"), 1e-6);
  whole.computeVertexNormals();
  return new Mesh(whole, material);
}

/** A sheet's shape from its corners. The last one joins the first. */
export const plan = (corners: readonly Corner[]) => {
  // It starts in the middle of a side, since the ends of an outline are not rounded.
  const [first, last] = [corners[0], corners[corners.length - 1]], start: Corner = [(first[0] + last[0]) / 2, (first[1] + last[1]) / 2];
  return new Shape(rough([start, ...corners, start]).slice(0, -1).map(([x, y]) => new Vector2(x, y)));
};

/** A rectangle with round corners. */
export const slab = (width: number, deep: number, round: number) => {
  const x = width / 2, y = deep / 2;
  return plan([[-x, -y, round], [x, -y, round], [x, y, round], [-x, y, round]]);
};

export const hole = (x: number, y: number, radius: number) => new Path().absarc(x, y, radius, 0, Math.PI * 2, true);

/** Part of a flat ring, from one angle to another. All the way round without them. */
export function ring(inner: number, outer: number, from = 0, to = Math.PI * 2) {
  const shape = new Shape().absarc(0, 0, outer, from, to, false) as Shape;
  if (to - from < Math.PI * 2) shape.absarc(0, 0, inner, to, from, true);
  else shape.holes.push(hole(0, 0, inner));
  return shape;
}

/** A knob on the y axis, `radius` metres wide to each side, with a white line that points back. */
export function knob(radius: number, tall: number) {
  const lobes = 12, rim = Array.from({ length: lobes * 6 }, (_, i) => {
    const turn = (i / (lobes * 6)) * Math.PI * 2, r = radius * (0.955 + 0.045 * Math.sqrt(Math.abs(Math.sin((turn * lobes) / 2))));
    return new Vector2(r * Math.cos(turn), r * Math.sin(turn));
  });
  const line = cut(slab(radius * 0.2, radius * 0.7, radius * 0.08), tall * 0.05, WHITE, tall * 0.01);
  line.position.set(0, tall * 0.98, -radius * 0.55);
  return new Group().add(cut(new Shape(rim), tall, BLACK, radius * 0.09), line);
}

/** A round steel bar along the y axis. */
export const bar = (radius: number, from: number, to: number) => spun([[0, from], [radius, from, 0.0008], [radius, to, 0.0008], [0, to]], STEEL);

/** A screw to turn by hand, along the y axis. */
export const screw = () =>
  spun([[0, 0], [0.0025, 0], [0.0025, 0.011], [0.0072, 0.0115, 0.0012], [0.008, 0.014, 0.0025], [0.0072, 0.0235, 0.002], [0, 0.0245]], STEEL);
