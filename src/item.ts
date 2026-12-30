import { Color, type BufferGeometry, type Object3D } from "three";
import { OpenVessel } from "./open-vessel.ts";
import type { Blown } from "./outline.ts";
import type { Liquid } from "./liquid.ts";
import { inked } from "./print.ts";
import { TipVessel } from "./tip-vessel.ts";
import { GRAVITY } from "./water.ts";

/** What equal items share: outlines, shapes of the parts, the print, and a stopper or lid. */
export interface Design extends Blown { parts?: Object3D[]; print?: BufferGeometry; cover?: Object3D }

/** A blue between light and dark, so that marks read on both. */
const INK = "#2e70c8";

/** Keeps what `make` gives for each size, so that ten equal items take little more memory than one. */
export function remembered<Size = void, Result = unknown>(make: (size: Size) => Result) {
  const known = new Map<Size, Result>();
  return (size: Size) => {
    const result = known.get(size) ?? make(size);
    known.set(size, result);
    return result;
  };
}

/** The measures of one size. A size that is not made gives an error that names the others. */
export function measuresOf<Sizes extends object>(sizes: Sizes, size: keyof Sizes) {
  if (!(size in sizes)) throw new RangeError(`No size ${String(size)}. There are ${Object.keys(sizes).join(", ")}.`);
  return sizes[size];
}

/** Flow in cm³ per second through a bore under a column of liquid, both in metres. Friction and the narrow stream take 40 %. */
export const flowThrough = (bore: number, column: number) => 0.6 * Math.PI * (bore / 2) ** 2 * Math.sqrt(2 * GRAVITY * column) * 1e6;

/** One item's own copies of the parts. The copies share their shapes. */
const copies = ({ parts = [], print }: Design, marks: Color, liquid: Liquid) => [...parts.map((part) => part.clone()), ...(print ? [inked(print, marks, liquid)] : [])];

/** An open vessel from the catalogue. */
export abstract class OpenItem extends OpenVessel {
  /** What it is sold as: in mL, or in mm across for funnels and dishes. */
  readonly size: number;
  /** Colour of the printed marks. Change it in place, like `color`. */
  readonly marks = new Color(INK);

  constructor(size: number, design: Design) {
    super(design.inside, design.wall, design.lip);
    this.size = size;
    this.build(...copies(design, this.marks, this.liquid));
    if (design.cover) this.cap(design.cover.clone());
  }

  override copy(source: this, recursive = true) {
    this.marks.copy(source.marks);
    return super.copy(source, recursive);
  }

  override clone(recursive = true) {
    return new (this.constructor as new (size: number) => this)(this.size).copy(this, recursive);
  }
}

/** A vessel from the catalogue that empties through its tip. */
export abstract class TipItem extends TipVessel {
  /** What it is sold as: in mL, or in mm across for funnels and dishes. */
  readonly size: number;
  /** Colour of the printed marks. Change it in place, like `color`. */
  readonly marks = new Color(INK);

  /** `fastest` is the flow when fully open, in cm³ per second. */
  constructor(size: number, design: Design, fastest: number) {
    super(design.inside, fastest);
    this.size = size;
    this.build(...copies(design, this.marks, this.liquid));
    if (design.cover) this.cap(design.cover.clone());
  }

  override copy(source: this, recursive = true) {
    this.marks.copy(source.marks);
    return super.copy(source, recursive);
  }

  override clone(recursive = true) {
    return new (this.constructor as new (size: number) => this)(this.size).copy(this, recursive);
  }
}
