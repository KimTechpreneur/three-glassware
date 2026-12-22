import { Group, Mesh, Vector3, type Color, type Object3D } from "three";
import { Liquid } from "./materials.ts";
import { seeThroughMesh, turned } from "./shapes.ts";
import { levelOf, volumeBelow, type Profile } from "./volume.ts";

/** Glassware that holds a liquid. One unit is one metre at scale 1, and volumes are in cm³. */
export abstract class Vessel extends Group {
  /** The most it can hold, in cm³. */
  readonly capacity: number;
  protected readonly inside: Profile;
  private readonly liquid: Liquid;
  private readonly contents: Mesh;
  private readonly parts: Object3D[] = [];
  private held = 0;
  private settled = { volume: -1, up: 0, level: 0 };

  constructor(inside: Profile, ink: number) {
    super();
    this.inside = inside;
    this.liquid = new Liquid(ink);
    this.capacity = volumeBelow(inside, inside[inside.length - 1][1]);
    this.contents = seeThroughMesh(turned(inside, 48), this.liquid.faces);
    this.contents.onBeforeRender = () => this.settle();
    this.contents.visible = false;
    this.build(this.contents);
  }

  override copy(source: this, recursive = true) {
    super.copy(source, false);
    if (recursive) for (const child of source.children) if (!source.parts.includes(child)) this.add(child.clone());
    this.color.copy(source.color);
    this.volume = source.volume;
    return this;
  }

  /** Volume of liquid inside, in cm³. */
  get volume() { return this.held; }
  set volume(cm3: number) {
    this.held = Math.min(this.capacity, cm3 > 0 ? cm3 : 0);
    this.contents.visible = this.held > 0;
  }

  /** Colour of the liquid. Change it in place, for example with `color.set("teal")`. */
  get color(): Color { return this.liquid.color; }

  /** World height of the liquid's surface, or of the floor when empty. */
  get level() {
    const { up, unit, y } = this.stance(), { settled, volume } = this;
    if (settled.volume !== volume || settled.up !== up) this.settled = { volume, up, level: levelOf(this.inside, volume, up) };
    return y + this.settled.level * unit;
  }

  /** World position where liquid leaves. */
  abstract get outlet(): Vector3;
  /** How fast liquid leaves now, in cm³ per second. */
  abstract get outflow(): number;

  /** Adds liquid and mixes the colours by volume. Whatever does not fit is lost. */
  receive(cm3: number, color: Color) {
    if (cm3 <= 0) return;
    this.color.lerp(color, cm3 / (this.volume + cm3));
    this.volume += cm3;
  }

  /** Draws a ring on the surface, `radius` metres from the middle. */
  ripple(radius: number, strength: number) {
    this.liquid.ripple(radius, strength);
  }

  /** Frees the memory this item uses on the graphics chip. */
  override dispose() {
    this.dispatchEvent({ type: "dispose" });
    for (const own of this.parts) own.traverse((part) => {
      if (!(part instanceof Mesh)) return;
      part.geometry.dispose();
      part.material.map?.dispose();
      part.material.dispose();
    });
  }

  /** Adds the item's own parts, which `copy` and `dispose` tell apart from what users add. */
  protected build(...parts: Object3D[]) {
    this.parts.push(...parts);
    this.add(...parts);
  }

  /** How upright it stands, from 1 to -1, its world scale, and the world height of its origin. */
  protected stance() {
    this.updateWorldMatrix(true, false);
    const e = this.matrixWorld.elements, unit = Math.hypot(e[4], e[5], e[6]);
    return { up: unit ? e[5] / unit : 1, unit, y: e[13] };
  }

  private settle() {
    const middle = this.inside[this.inside.length - 1][1] / 2;
    this.liquid.settle(this.level, this.localToWorld(new Vector3(0, middle, 0)), this.stance().unit);
  }
}
