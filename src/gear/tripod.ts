import {
  DataTexture, DoubleSide, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, type Object3D,
} from "three";
import { RUBBER } from "../materials.ts";
import { remembered } from "../item.ts";
import { fused, solid } from "../shapes.ts";
import { area, Gear } from "./gear.ts";
import { bar, cut, slab, STEEL } from "./parts.ts";

/** Height of the ring, half its inner and outer width, and how thick it is, in metres. */
const RING = { top: 0.21, inner: 0.06, outer: 0.075, thick: 0.004 };
/** A gauze of 150 by 150 mm with a ceramic centre 100 mm wide, which stands out of the wire on both sides. */
const GAUZE = { width: 0.15, y: RING.top + 0.0006, wire: 0.0021 };
const CENTRE = { radius: 0.05, thick: 0.0012 };
const TOP = GAUZE.y + CENTRE.thick;
/** Where the legs stand. */
const FOOT = 0.084;

const CERAMIC = new MeshStandardMaterial({ color: "#eceae4", roughness: 0.9 });

/** Wires that cross over and under each other. */
const wires = remembered(() => {
  const size = 32, data = new Uint8Array(size * size * 4);
  /** Height of a wire's round top, from 1 along its middle to 0 at its edges and beyond. */
  const height = (at: number) => Math.sqrt(Math.max(0, 1 - ((((at * 2) / size) % 1 - 0.5) / 0.17) ** 2));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const across = height(y + 0.5), up = height(x + 0.5), crossed = Math.floor((x * 2) / size) === Math.floor((y * 2) / size);
    const light = 80 + 175 * (across && up ? (crossed ? across : up) : Math.max(across, up));
    data.set([light, light, light, across || up ? 255 : 0], (y * size + x) * 4);
  }
  const map = new DataTexture(data, size, size);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.setScalar(GAUZE.width / (2 * GAUZE.wire));
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = map.needsUpdate = true;
  map.anisotropy = 8;
  return new MeshStandardMaterial({ map, metalness: 1, roughness: 0.45, side: DoubleSide, transparent: true, depthWrite: false });
});

const design = remembered(() => {
  const { top, inner, outer, thick } = RING, middle = (inner + outer) / 2, low = top - thick, lean = Math.atan((FOOT - middle) / low), length = low / Math.cos(lean);
  const ring = solid([[middle, low], [outer, low, 0.001], [outer, top, 0.001], [inner, top, 0.001], [inner, low, 0.001], [middle, low]], STEEL);
  const place = (part: Mesh, turn: number) => {
    part.rotation.set(0, turn, lean, "YXZ");
    part.position.set(Math.cos(turn) * middle, low, -Math.sin(turn) * middle);
    return part;
  };
  const turns = [0.5, 0.5 + 2 / 3, 0.5 + 4 / 3].map((half) => half * Math.PI);
  const legs = turns.map((turn) => place(bar(0.004, 0.002 - length, 0.001), turn));
  // A leaning foot reaches a little lower than its middle.
  const sole = 0.0004 - length, feet = turns.map((turn) => place(solid([[0, sole], [0.0062, sole, 0.0015], [0.0056, 0.014 - length, 0.001], [0.0038, 0.014 - length]], RUBBER), turn));
  const sheet = new Mesh(new PlaneGeometry(GAUZE.width, GAUZE.width).rotateX(-Math.PI / 2), wires());
  sheet.position.y = GAUZE.y;
  // Before the glass that stands on it.
  sheet.renderOrder = -1;
  const hem = slab(GAUZE.width, GAUZE.width, 0.002);
  hem.holes.push(slab(GAUZE.width - 0.007, GAUZE.width - 0.007, 0.001));
  const edge = cut(hem, 0.0014, STEEL, 0.0004);
  edge.position.y = GAUZE.y - 0.0006;
  const { radius, thick: out } = CENTRE, centre = solid([[0, -out], [radius, -out, out], [radius, out, out], [0, out]], CERAMIC);
  centre.position.y = GAUZE.y;
  return new Group().add(fused(ring, edge, ...legs), fused(...feet), sheet, centre);
});

/** A tripod with a wire gauze on it, high enough for a burner underneath. */
export class Tripod extends Gear {
  /** Height of the gauze. */
  override readonly top = TOP;
  override readonly surface = area(GAUZE.width, GAUZE.width);

  constructor() {
    super();
    this.build(design().clone());
  }

  /** Stands an item on the middle of the gauze. */
  hold(item: Object3D) {
    this.add(item);
    item.position.set(0, TOP, 0);
  }
}
