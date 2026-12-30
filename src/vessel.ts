import { Group, Mesh, Vector3, type Color, type ColorRepresentation, type Object3D, type Object3DEventMap } from "three";
import type { Lip } from "./lip.ts";
import { Liquid } from "./materials.ts";
import { seeThroughMesh, turned } from "./shapes.ts";
import { Slosh, STEEPEST } from "./slosh.ts";
import { levelOf, radiusAt, sine, surfaceArea, tiltLeft, volumeBelow, type Profile } from "./volume.ts";
import { meniscus } from "./water.ts";

/** Thickness of the glass, in metres, for liquid that runs down the outside. */
const GLASS_WALL = 0.0025;
/** The least light that a colour lets through, the same as when it is drawn. Without it, no water could thin out a pure red. */
const DARKEST = 0.002;
/** How many points go round a stream. */
export const SIDES = 20;

export interface VesselEvents extends Object3DEventMap {
  /** The last of the liquid has left. */
  empty: object;
}

/** What a liquid is made of, for when its colour is not enough. */
export interface Contents {
  /** In cm³. Changing it keeps the strength. */
  volume: number;
  /** Goes up when the mixture changes, so that a vessel notices even if the volume stays the same. */
  readonly changes?: number;
  /** Mixes in another, or that many cm³ of water, and returns itself. */
  add(more: Contents | number): Contents;
  /** Takes `cm3` out and hands it over. */
  take(cm3: number): Contents;
  clone(): Contents;
  /** Linear red, green and blue of white light after `cm` of it. */
  color(cm: number): [number, number, number];
  /** Share of what is behind `cm` of it that solids hide, from 0 for clear to 1. */
  cloudiness(cm: number): number;
}

/** How liquid leaves a vessel right now, in world space. */
export interface Jet {
  /** Where it leaves the glass. */
  lip: Vector3;
  velocity: Vector3;
  /** How many times wider than thick it is at the lip. */
  flat: number;
  /** Radius of the wet end that a drop hangs from, in metres. */
  tip: number;
  /** Whether a hanging drop stays when the flow stops. */
  clings: boolean;
  /** How high liquid stands in a mouth that it only partly fills, in metres, and the outline of the wet part from one end of the surface round to the other and back. */
  head: number;
  wet: Vector3[];
}

export const newJet = (): Jet => ({
  lip: new Vector3(), velocity: new Vector3(), flat: 1, tip: 0, clings: false, head: 0, wet: Array.from({ length: SIDES }, () => new Vector3()),
});

/** Light through two liquids that share a vessel, when `share` of it is the second. */
const through = (one: number, other: number, share: number) =>
  (share < 1 && one !== other ? Math.max(one, DARKEST) ** (1 - share) * Math.max(other, DARKEST) ** share : other);

/** A surface worked out for one volume and tilt, kept until either changes. */
const unknown = () => ({ volume: -1, up: 0, level: NaN });
const spot = new Vector3(), axis = new Vector3();

/** Glassware that holds a liquid. One unit is one metre at scale 1, and volumes are in cm³. */
export abstract class Vessel extends Group<VesselEvents> {
  /** The most it can hold, in cm³. */
  readonly capacity: number;
  protected readonly inside: Profile;
  protected readonly liquid: Liquid;
  private readonly body: Mesh;
  private readonly parts: Object3D[] = [];
  private readonly slosh = new Slosh();
  private readonly calm = unknown();
  private readonly tilted = unknown();
  private readonly pose = { up: 1, unit: 1, y: 0 };
  /** Where rings spread from, in the vessel's own space. */
  private readonly middle: Vector3;
  private held = 0;
  private made?: Contents;
  /** The `changes` of the contents that the colour was taken from. */
  private seen?: number;
  private cover?: Object3D;

  /** Give it the lip of the glass, whose rim is at height `rim`, if liquid can stand in it. */
  constructor(inside: Profile, lip?: Lip, rim = 0) {
    super();
    this.inside = inside;
    this.liquid = new Liquid(lip, rim);
    const top = inside[inside.length - 1][1];
    this.capacity = volumeBelow(inside, top);
    this.middle = new Vector3(0, top / 2, 0);
    this.body = seeThroughMesh(turned(inside), this.liquid.faces);
    this.body.onBeforeRender = () => this.settle();
    this.body.visible = false;
    this.build(this.body);
  }

  override copy(source: this, recursive = true) {
    super.copy(source, false);
    if (recursive) for (const child of source.children) if (!source.parts.includes(child)) this.add(child.clone());
    this.closed = source.closed;
    this.color.copy(source.color);
    this.liquid.cloud = source.cloud;
    this.made = source.made?.clone();
    this.volume = source.volume;
    return this;
  }

  /** Volume of liquid inside, in cm³. */
  get volume() {
    this.refresh();
    return this.held;
  }
  set volume(cm3: number) {
    this.refresh();
    this.fit(cm3);
  }

  /** What the liquid is made of. Setting it sets the volume and the colour too. Most liquids are a volume and a colour, and have none. */
  get contents() { return this.made; }
  set contents(contents: Contents | undefined) {
    this.made = contents;
    this.seen = contents?.changes;
    this.liquid.cloud = 0;
    if (!contents) return;
    this.fit(contents.volume);
    this.tint(contents);
  }

  /** Colour of the liquid. Anything that Three.js takes for a colour sets it. */
  get color(): Color {
    this.refresh();
    return this.liquid.color;
  }
  set color(color: ColorRepresentation) { this.color.set(color); }

  /** Whether its stopper or lid is on. Nothing gets in or out then. A vessel without one is always open. */
  get closed() { return !!this.cover?.visible; }
  set closed(on: boolean) { if (this.cover) this.cover.visible = on; }

  /** How cloudy solids in its contents make it, from 0 for clear to 1 for milky. */
  get cloud() {
    this.refresh();
    return this.liquid.cloud;
  }

  /** World height of the calm surface, or of the floor when empty. */
  get level() {
    const { up, unit, y } = this.stance();
    return y + this.find(this.calm, up) * unit;
  }

  /** Which way the surface faces. Straight up unless `update` finds that it swings. */
  get normal(): Vector3 { return this.slosh.normal; }

  /** World height of the lowest point of the mouth. */
  get brim() {
    const { up, unit, y } = this.stance(), [radius, height] = this.mouth;
    return y + (height * up - radius * sine(up)) * unit;
  }

  /** World position where liquid leaves. */
  abstract get outlet(): Vector3;
  /** How fast liquid leaves now, in cm³ per second. */
  abstract get outflow(): number;

  /** Adds liquid and returns what did not fit, in cm³. Contents mix, with plain liquid as water. Without any, colours mix as light through both. */
  receive(cm3: number, color = this.color, contents?: Contents) {
    if (!(cm3 > 0)) return 0;
    const { volume, color: mine, capacity, made } = this, share = cm3 / (volume + cm3);
    const mixture = made ? made.add(contents ?? cm3) : contents?.clone().add(volume);
    if (mixture) this.contents = mixture;
    else {
      mine.setRGB(through(mine.r, color.r, share), through(mine.g, color.g, share), through(mine.b, color.b, share));
      this.volume = volume + cm3;
    }
    return Math.max(0, volume + cm3 - capacity);
  }

  /** Takes out what leaves in `seconds` and returns it, in cm³. */
  drain(seconds: number) {
    const leaving = Math.min(this.volume, this.outflow * seconds);
    this.volume -= leaving;
    return leaving;
  }

  /** Lets the surface swing when the vessel is moved. Call it every frame, or never for a calm surface. */
  update(seconds: number) {
    const { up, unit } = this.stance(), { inside, slosh, volume } = this;
    if (!(seconds > 0) || !unit) return;
    const height = this.mouth[1] / 2;
    if (!slosh.follow(spot.set(0, height, 0).applyMatrix4(this.matrixWorld), unit, seconds) || !volume) return;
    const area = surfaceArea(inside, this.find(this.calm, up), up);
    slosh.step(Math.sqrt(area / Math.PI), (volume * 1e-6) / area, tiltLeft(inside, volume, Math.acos(Math.min(1, up)), STEEPEST), seconds);
  }

  /** World height of the surface above or below a point. */
  surfaceAt(point: Vector3) {
    const { up, unit } = this.stance(), e = this.matrixWorld.elements, n = this.normal;
    const depth = (n.y < 1 ? this.find(this.tilted, (e[4] * n.x + e[5] * n.y + e[6] * n.z) / (unit || 1)) : this.find(this.calm, up)) * unit;
    return e[13] + (depth - (point.x - e[12]) * n.x - (point.z - e[14]) * n.z) / n.y;
  }

  /** World position of the middle of the mouth. */
  getMouth(target: Vector3) {
    this.stance();
    return target.set(0, this.mouth[1], 0).applyMatrix4(this.matrixWorld);
  }

  /** Whether a world point is over the mouth, or already inside. */
  catches(point: Vector3) {
    const { up, unit } = this.stance(), [radius, top] = this.mouth, height = this.split(point);
    if (this.closed || height < this.inside[0][1]) return false;
    if (height <= top) return spot.length() <= radiusAt(this.inside, height) * unit;
    // Straight down to the plane of the mouth, which moves the point away from the axis when the vessel leans.
    spot.addScaledVector(axis, height - top);
    spot.y -= ((height - top) * unit) / up;
    return up > 0 && spot.length() <= radius * unit;
  }

  /** Moves a world point off the glass, to `gap` metres from its inside or outside. Returns whether it had to. */
  hug(point: Vector3, within: boolean, gap: number) {
    const height = this.split(point), [, top] = this.mouth, { unit } = this.pose;
    if (height > top || height < 0) return false;
    const off = spot.length(), wall = radiusAt(this.inside, height), limit = (within ? Math.max(0, wall - gap) : wall + GLASS_WALL + gap) * unit;
    if (!off || off > limit !== within) return false;
    point.addScaledVector(spot, limit / off - 1);
    return true;
  }

  /** Fills in how liquid leaves now. */
  abstract aim(jet: Jet): void;

  /** Fills in how liquid runs over the rim of a full vessel. */
  overflow(jet: Jet) {
    this.lowest(jet.lip, this.mouth);
    jet.velocity.subVectors(jet.lip, this.getMouth(spot)).setLength(0.1 * this.pose.unit);
    jet.flat = 3;
  }

  /** Draws a ring on the surface, `radius` metres round the world point `at`, or round the last one. */
  ripple(radius: number, strength: number, at?: Vector3) {
    if (at) this.worldToLocal(this.middle.copy(at));
    this.liquid.ripple(radius, strength);
  }

  // A renderer calls this before it looks at what is visible.
  override updateMatrixWorld(force?: boolean) {
    this.refresh();
    super.updateMatrixWorld(force);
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
    if (parts.length) this.add(...parts);
  }

  /** Adds a stopper or lid, which is on until `closed` takes it off. */
  protected cap(cover: Object3D) {
    this.cover = cover;
    this.build(cover);
  }

  /** How upright it stands, from 1 to -1, its world scale, and the world height of its origin. The object is reused. */
  protected stance() {
    this.updateWorldMatrix(true, false);
    const { pose } = this, e = this.matrixWorld.elements;
    // Math.hypot is slow and leaves garbage.
    pose.unit = Math.sqrt(e[4] ** 2 + e[5] ** 2 + e[6] ** 2);
    pose.up = pose.unit ? e[5] / pose.unit : 1;
    pose.y = e[13];
    return pose;
  }

  /** World position of the lowest point of a hoop round the axis. */
  protected lowest(target: Vector3, [radius, height]: Profile[number]) {
    const angle = this.downhill();
    return target.set(radius * Math.cos(angle), height, radius * Math.sin(angle)).applyMatrix4(this.matrixWorld);
  }

  /** The way round the axis to the lowest side, in radians. */
  protected downhill() {
    this.updateWorldMatrix(true, false);
    const e = this.matrixWorld.elements;
    return Math.atan2(-e[9], -e[1]);
  }

  /** Height of the surface above the origin along its own normal, in metres. */
  private find(surface: ReturnType<typeof unknown>, up: number) {
    const { volume } = this;
    if (surface.volume !== volume || surface.up !== up) {
      surface.level = levelOf(this.inside, volume, up, surface.level);
      surface.volume = volume;
      surface.up = up;
    }
    return surface.level;
  }

  protected get mouth() { return this.inside[this.inside.length - 1]; }

  /** Splits a world point into its height up the vessel in metres, which it returns, and its way out from the axis in `spot`. */
  private split(point: Vector3) {
    const { unit } = this.stance(), e = this.matrixWorld.elements;
    axis.set(e[4], e[5], e[6]);
    spot.set(point.x - e[12], point.y - e[13], point.z - e[14]);
    const height = spot.dot(axis) / (unit * unit || 1);
    spot.addScaledVector(axis, -height);
    return height;
  }

  /** Follows contents that somebody added to directly. */
  private refresh() {
    const { made } = this;
    if (made && (made.volume !== this.held || made.changes !== this.seen)) this.contents = made;
  }

  private fit(cm3: number) {
    const before = this.held;
    this.held = Math.min(this.capacity, cm3 > 0 ? cm3 : 0);
    if (this.made) this.made.volume = this.held;
    this.body.visible = this.held > 0;
    if (!before || this.held) return;
    this.liquid.empty();
    this.dispatchEvent({ type: "empty" });
  }

  /** Takes the look of light that has gone straight through the widest part. */
  private tint(contents: Contents) {
    const cm = 200 * Math.max(...this.inside.map(([radius]) => radius));
    this.liquid.color.setRGB(...contents.color(cm));
    this.liquid.cloud = contents.cloudiness(cm);
  }

  private settle() {
    const { up, unit } = this.stance(), { inside } = this, height = this.find(this.calm, up) / Math.max(up, 0.1), radius = radiusAt(inside, height);
    // Liquid climbs less where the glass widens and not at all in a tilted tube, and it ends at the brim.
    const widens = Math.abs(radiusAt(inside, height + 0.004) - radius) / 0.004, steep = Math.max(0, 1 - 5 * widens) * Math.max(0, 4 * up - 3);
    const climb = Math.max(0, Math.min(steep * meniscus(radius), (this.brim - this.level) / (unit || 1))), at = this.localToWorld(spot.copy(this.middle));
    this.liquid.settle(this.surfaceAt(at), at, unit, this.normal, climb, radius);
  }
}
