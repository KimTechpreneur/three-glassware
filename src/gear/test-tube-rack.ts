import { DataTexture, Float32BufferAttribute, Group, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, type Mesh, type Object3D } from "three";
import { remembered } from "../item.ts";
import { fused, solid } from "../shapes.ts";
import { area, Gear } from "./gear.ts";
import { cut, hole, plan, slab } from "./parts.ts";

/** Width of the holes in metres, for test tubes of each size in mL. A rolled rim has to pass. */
const HOLES = { 20: 0.022, 70: 0.033, 100: 0.039 };
type Size = keyof typeof HOLES;
const PLACES = 6;
/** Thickness of the boards, heights of the shelf and of the ends, and where a tube stands in its hollow. */
const BOARD = 0.01;
const SHELF = 0.088;
const HEIGHT = 0.114;
const FLOOR = 0.005;
/** How far the holes are in front of the middle. The pegs stand behind them. */
const FRONT = 0.012;
/** Width and depth of the board that the tubes stand in. */
const boardOf = (size: Size) => ({ inner: PLACES * (HOLES[size] + 0.017) - 0.006, deep: HOLES[size] + 0.042 });
const across = (size: Size, place: number) => (place - (PLACES - 1) / 2) * (HOLES[size] + 0.017);

/** Pale beech, with uneven lines that run along the boards. */
const wood = remembered(() => {
  const long = 64, wide = 128, data = new Uint8Array(long * wide * 4);
  // Scattered values, joined smoothly, that repeat after `every`.
  const uneven = (at: number, every: number) => {
    const spot = (n: number) => (Math.sin(((n + every) % every) * 78.233 + every) * 43758.5453) % 1, low = Math.floor(at), share = at - low;
    return spot(low) + (spot(low + 1) - spot(low)) * share * share * (3 - 2 * share);
  };
  for (let y = 0; y < wide; y++) for (let x = 0; x < long; x++) {
    const line = y / wide + 0.012 * Math.sin((x / long) * Math.PI * 2);
    const grain = 5 * uneven(line * 7, 7) + 5 * uneven(line * 19, 19) + 6 * uneven(line * 53, 53);
    data.set([222 - grain, 189 - 1.3 * grain, 148 - 1.5 * grain, 255], (y * long + x) * 4);
  }
  const map = new DataTexture(data, long, wide);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.colorSpace = SRGBColorSpace;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = map.needsUpdate = true;
  map.anisotropy = 8;
  return new MeshStandardMaterial({ map, roughness: 0.6 });
});

/** Lays the grain along x, or along y for a peg, so that it runs on over edges and ends. */
function grained(part: Mesh, upright = false) {
  const { position } = part.geometry.attributes, at: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    at.push(...(upright ? [y * 5, (x + z) * 9] : [x * 5, (y + z) * 9]));
  }
  part.geometry.setAttribute("uv", new Float32BufferAttribute(at, 2));
  return part;
}

const design = remembered((size: Size) => {
  const radius = HOLES[size] / 2, material = wood(), { inner, deep } = boardOf(size);
  const places = Array.from({ length: PLACES }, (_, place) => across(size, place));
  const board = (depth: number, back: number) => {
    const shape = slab(inner + 0.002, depth, 0.001);
    shape.holes.push(...places.map((x) => hole(x, back, radius)));
    return grained(cut(shape, BOARD, material, 0.001));
  };
  const base = board(deep, -FRONT), shelf = board(deep - 2 * FRONT, 0);
  shelf.position.set(0, SHELF, FRONT);
  const ends = [-1, 1].map((side) => {
    const foot = -HEIGHT / 2, end = grained(cut(plan([[foot, -deep / 2, 0.001], [-foot, -deep / 2, 0.012], [-foot, deep / 2, 0.012], [foot, deep / 2, 0.001]]), BOARD, material, 0.001));
    end.rotation.z = Math.PI / 2;
    end.position.set((side * (inner + BOARD)) / 2 + BOARD / 2, HEIGHT / 2, 0);
    return end;
  });
  const hollows = places.flatMap((x) => {
    const wide = radius + 0.0005, hollow = solid([[wide, BOARD - 0.0008], [wide, FLOOR, 0.0028], [0, FLOOR]], material), under = solid([[0, 0.0004], [wide, 0.0004]], material);
    return [hollow, under].map((part) => {
      part.position.set(x, 0, FRONT);
      return grained(part);
    });
  });
  const pegs = places.map((x) => {
    const peg = grained(solid([[0, 0.005], [0.004, 0.005], [0.004, 0.1, 0.0035], [0, 0.1]], material), true);
    peg.position.set(x, 0, 0.011 - deep / 2);
    return peg;
  });
  return new Group().add(fused(base, shelf, ...ends, ...hollows, ...pegs));
});

/** A wooden rack for six test tubes of 20, 70 or 100 mL, with pegs behind them to dry six more. */
export class TestTubeRack extends Gear {
  override readonly top = BOARD;
  override readonly surface;
  readonly size: Size;

  constructor(size: Size = 20) {
    super();
    const { inner, deep } = boardOf(size);
    this.size = size;
    this.surface = area(inner, deep);
    this.build(design(size).clone());
  }

  /** Puts a tube in a place, counted from 0 on the left. */
  hold(tube: Object3D, place: number) {
    this.add(tube);
    tube.position.set(across(this.size, place), FLOOR, FRONT);
  }

  override clone(recursive = true) {
    return new TestTubeRack(this.size).copy(this, recursive) as this;
  }
}
