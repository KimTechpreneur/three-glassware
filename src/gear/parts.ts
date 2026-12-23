import { ExtrudeGeometry, Mesh, MeshStandardMaterial, Path, Shape, Vector2, type Material } from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { outline, type Corner } from "../outline.ts";
import { solid } from "../shapes.ts";

export const STEEL = new MeshStandardMaterial({ color: "#c5cad2", metalness: 1, roughness: 0.3 });
export const IRON = new MeshStandardMaterial({ color: "#48525f", metalness: 0.3, roughness: 0.48 });
export const CORK = new MeshStandardMaterial({ color: "#a07f5c", roughness: 0.95 });

/** A sheet `tall` metres thick that lies on the bench, with soft edges. The shape is seen from above, with its y axis pointing back. */
export function cut(shape: Shape, tall: number, material: Material, edge = 0.0007) {
  const sheet = new ExtrudeGeometry(shape, {
    depth: tall - 2 * edge, bevelThickness: edge, bevelSize: edge, bevelOffset: -edge, bevelSegments: 3, curveSegments: 24,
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
  return new Shape(outline([start, ...corners, start]).slice(0, -1).map(([x, y]) => new Vector2(x, y)));
};

/** A rectangle with round corners. */
export const slab = (width: number, deep: number, round: number) => {
  const x = width / 2, y = deep / 2;
  return plan([[-x, -y, round], [x, -y, round], [x, y, round], [-x, y, round]]);
};

export const hole = (x: number, y: number, radius: number) => new Path().absarc(x, y, radius, 0, Math.PI * 2, true);

/** A round steel bar along the y axis. */
export const bar = (radius: number, from: number, to: number) => solid([[0, from], [radius, from, 0.0008], [radius, to, 0.0008], [0, to]], STEEL);

/** A screw to turn by hand, along the y axis. */
export const screw = () =>
  solid([[0, 0], [0.0025, 0], [0.0025, 0.011], [0.0072, 0.0115, 0.0012], [0.008, 0.014, 0.0025], [0.0072, 0.0235, 0.002], [0, 0.0245]], STEEL);
