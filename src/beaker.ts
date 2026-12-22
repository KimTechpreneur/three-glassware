import { Vector3 } from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { GLASS } from "./materials.ts";
import { OpenVessel } from "./open-vessel.ts";
import { graduations, seeThroughMesh, turned } from "./shapes.ts";
import { levelOf, type Profile } from "./volume.ts";

const INSIDE: Profile = [[0, 0.0035], [0.0302, 0.0035], [0.0302, 0.08]];
const WALL: Profile = [
  [0, 0.0012], [0.028, 0.001], [0.0305, 0], [0.0322, 0.004], [0.0322, 0.077], [0.0345, 0.0805], [0.0348, 0.082], [0.0335, 0.0828],
  [0.0305, 0.0785], [0.0304, 0.0055], [0.028, 0.0034],
];
const SPOUT = { length: 0.0085, halfWidth: 0.42 };

/** Length of the pouring lip, which points along -x. */
function spout(angle: number) {
  const off = Math.PI - Math.abs(angle);
  return off < SPOUT.halfWidth ? SPOUT.length * Math.cos((off / SPOUT.halfWidth) * (Math.PI / 2)) ** 2 : 0;
}

function wall() {
  const round = turned(WALL, 72);
  // Without these, the two ends of the turned shape join into one smooth surface.
  round.deleteAttribute("uv").deleteAttribute("normal");
  const shape = mergeVertices(round), points = shape.getAttribute("position"), p = new Vector3();
  for (let i = 0; i < points.count; i++) {
    p.fromBufferAttribute(points, i);
    const flare = Math.max(0, (p.y - 0.066) / 0.017);
    points.setX(i, p.x - spout(Math.atan2(p.z, p.x)) * flare ** 2);
  }
  shape.computeVertexNormals();
  return seeThroughMesh(shape, GLASS);
}

/** A 200 cm³ beaker. Its pouring lip points along -x, so a positive `rotation.z` tips it forward. */
export class Beaker extends OpenVessel {
  constructor() {
    super(INSIDE, 0.3, [0.0335, 0.0825]);
    this.build(wall(), graduations([50, 100, 150, 200], (volume) => levelOf(INSIDE, volume), [0.0325, 0.077], [0.0325, 0.008], 1.7));
  }

  protected override spout(angle: number) { return spout(angle); }
}
