import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Group, InstancedMesh, Mesh, SphereGeometry, Vector3 } from "three";
import { Liquid } from "./materials.ts";
import type { Jet, Vessel } from "./vessel.ts";
import { GRAVITY, TENSION, ballRadius } from "./water.ts";

/** Seconds between the slices of a stream, and the most slices in the air at once. */
const STEP = 1 / 60;
const SLICES = 64;
const RINGS = 2 * SLICES + 32;
const SIDES = 12;
const BEADS = 96;
/** Rings that draw a hanging drop. */
const HANGING = 16;
/**
 * A thread of radius a grows waves at 0.3433√(σ/ρa³) and breaks once they are 13 e-foldings larger, into one drop for every
 * 9.02a of its length (Rayleigh, Weber). This is the time to break, summed over a fall and written in terms of speed.
 */
const BREAK = (13 * 1.75 * GRAVITY) / (0.3433 * Math.sqrt(TENSION));
const WAVE = 9.02;
/** Share of the time to break after which it shows. */
const BREAKING = 0.75;
/** Seconds in which surface tension pulls a flat stream round, and in which a new drop stops wobbling. */
const ROUNDING = 0.05;

const TURNS = Array.from({ length: SIDES }, (_, i) => (2 * Math.PI * i) / SIDES);
const COS = TURNS.map(Math.cos), SIN = TURNS.map(Math.sin);

/** A slice of stream or a whole drop, as it set off. The rest follows from its age. */
interface Slice {
  readonly from: Vector3;
  readonly velocity: Vector3;
  age: number;
  /** Age at which it set off from there: 0, or when it last touched the glass. */
  start: number;
  volume: number;
  /** In cm³ per second, or 0 for a whole drop. */
  flow: number;
  flat: number;
  /** Whether it left right behind the slice before it. */
  joined: boolean;
  /** Age at which its thread breaks, how many drops per second it breaks into, and the count of them so far. */
  breaks: number;
  beat: number;
  count: number;
  /** Whether it goes into the vessel below, once it has passed the mouth. */
  caught?: boolean;
}

/** Hears of everything that arrives below. `speed` is in m/s. */
type Landed = (volume: number, whole: boolean, caught: boolean, at: Vector3, speed: number) => void;

const at = new Vector3(), way = new Vector3(), across = new Vector3(), mouth = new Vector3(), foot = new Vector3(), now = new Vector3(), pace = new Vector3();

const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Liquid in the air: single drops, and streams that thin and break into drops as they fall. */
export class Stream extends Group {
  private readonly liquid = new Liquid();
  private readonly skin = new Mesh(new BufferGeometry(), this.liquid.faces.front);
  private readonly beads = new InstancedMesh(new SphereGeometry(1, 14, 10), this.liquid.faces.front, BEADS);
  private readonly points = new BufferAttribute(new Float32Array(RINGS * SIDES * 3), 3).setUsage(DynamicDrawUsage);
  private readonly normals = new BufferAttribute(new Float32Array(RINGS * SIDES * 3), 3).setUsage(DynamicDrawUsage);
  private rings = 0;
  /** The ring that was drawn last. */
  private readonly last = { at: new Vector3(), way: new Vector3(), age: 0, wide: 0, thick: 0 };
  /** The slices in the air are the `length` ones from `first` on, oldest first. They are used again and again. */
  private readonly slices: Slice[] = Array.from({ length: SLICES }, () => (
    { from: new Vector3(), velocity: new Vector3(), age: 0, start: 0, volume: 0, flow: 0, flat: 1, joined: false, breaks: 0, beat: 0, count: 0, caught: undefined }));
  private first = 0;
  private length = 0;
  /** Age at which the oldest slice lands. */
  private end = 0;
  /** Where the slice before it landed, and whether that was in the vessel. */
  private readonly mark = new Vector3();
  private went?: boolean;
  /** What has left but is not in a slice yet, and for how long that has been. */
  private pending = 0;
  private clock = 0;
  /** Flow of the stream that is still running, in cm³ per second. */
  private flow = 0;
  /** Whether its newest slice is there to follow on from. */
  private begun = false;
  private unit = 1;
  /** Level and square to the flow, so that all rings line up. */
  private readonly side = new Vector3(0, 0, 1);
  private readonly landed: Landed;

  constructor(landed: Landed) {
    super();
    this.landed = landed;
    const index: number[] = [];
    for (let ring = 0; ring < (RINGS - 1) * SIDES; ring += SIDES) for (let i = 0; i < SIDES; i++) {
      const a = ring + i, b = ring + ((i + 1) % SIDES);
      index.push(a, a + SIDES, b, b, a + SIDES, b + SIDES);
    }
    this.skin.geometry.setAttribute("position", this.points).setAttribute("normal", this.normals).setIndex(index);
    this.beads.instanceMatrix.setUsage(DynamicDrawUsage);
    this.skin.frustumCulled = this.beads.frustumCulled = false;
    // Until the first `draw`, the beads would all be huge.
    this.skin.visible = this.beads.visible = false;
    this.add(this.skin, this.beads);
  }

  get color() { return this.liquid.color; }

  /** Takes the look of the liquid in a vessel. */
  match({ color, cloud }: Vessel) {
    this.liquid.color.copy(color);
    this.liquid.cloud = cloud;
  }

  /** Volume in the air, in cm³. */
  get volume() {
    let sum = this.pending;
    for (let i = 0; i < this.length; i++) sum += this.slice(i).volume;
    return sum;
  }

  override dispose() {
    this.dispatchEvent({ type: "dispose" });
    this.skin.geometry.dispose();
    this.beads.geometry.dispose();
    this.beads.dispose();
    this.liquid.faces.front.dispose();
  }

  /** Makes everything in the air `seconds` older. `unit` is the world size of a metre. */
  pass(seconds: number, unit: number) {
    this.unit = unit;
    for (let i = 0; i < this.length; i++) this.slice(i).age += seconds;
  }

  /** Adds `volume` that left in the last `seconds`. Set `caught` when it is known where it goes. */
  feed(jet: Jet, volume: number, seconds: number, caught?: boolean) {
    this.pending += volume;
    this.clock += seconds;
    this.flow = volume / seconds;
    this.lift(jet);
    const made = Math.floor(this.clock / STEP), share = this.pending / made;
    this.clock -= made * STEP;
    for (let i = made; i--;) this.cutSlice(jet, share, this.clock + i * STEP, STEP, caught);
    const { x, z } = jet.velocity;
    if (x * x + z * z > 1e-4 * jet.velocity.lengthSq()) this.side.set(z, 0, -x).normalize();
  }

  /** Ends the stream. Its tail falls after the rest. */
  stop(jet: Jet) {
    if (this.pending) this.cutSlice(jet, this.pending, 0, this.clock);
    this.clock = this.flow = 0;
    this.begun = false;
  }

  /** Takes everything out of the air. */
  reset() {
    this.length = this.pending = this.clock = this.flow = 0;
    this.begun = false;
  }

  /** Lets go of a whole drop, `age` seconds ago. */
  drop(jet: Jet, volume: number, age: number) {
    this.push(jet.lip, jet.velocity, volume, age).from.y -= 1.3 * ballRadius(volume) * this.unit;
  }

  /** Hands over what has arrived in the vessel below, or on the ground at its foot. */
  land(target: Vessel) {
    for (let i = 0, went = this.went; i < this.length; i++) {
      const slice = this.slice(i);
      this.touch(slice, target);
      // A stream parts where some of it goes in and the rest does not.
      if (slice.caught !== undefined && slice.caught !== went) slice.joined = false;
      went = slice.caught;
    }
    for (; this.length; this.first = (this.first + 1) % SLICES, this.length--) {
      const slice = this.slice(0), caught = this.enters(slice, target);
      this.end = this.reach(slice, caught ? target.level : target.getWorldPosition(foot).y);
      this.place(slice, this.end, target);
      if (caught) {
        this.end = this.reach(slice, target.surfaceAt(at));
        this.place(slice, this.end, target);
      }
      if (slice.age < this.end) return;
      this.went = caught;
      this.mark.copy(at);
      this.landed(slice.volume, !slice.flow, caught, at, Math.abs(way.y) / this.unit);
    }
  }

  /** Draws everything in the air, and a drop of `hanging` cm³ that lets go at `full`. Beads may follow, and then `drawn`. */
  draw(jet: Jet, target: Vessel, hanging = 0, full = 1) {
    this.rings = this.beads.count = 0;
    if (hanging) this.drawHanging(jet, hanging, full);
    if (this.flow) this.drawLip(jet);
    for (let i = this.length - 1; i >= 0; i--) {
      const slice = this.slice(i), newer = i < this.length - 1 ? this.slice(i + 1) : undefined, followed = newer ? newer.joined : this.begun;
      if (!followed && !slice.joined) this.drawDrop(slice, target);
      else this.drawSlice(slice, target, newer, followed, i === 0);
    }
  }

  /** Draws a ball of liquid, stretched upright by `tall` at the same volume. */
  bead(where: Vector3, radius: number, tall = 1) {
    const { beads } = this;
    if (beads.count === BEADS) return;
    const to = beads.instanceMatrix.array, i = beads.count++ * 16, size = radius * this.unit;
    to[i] = to[i + 10] = size / Math.sqrt(tall);
    to[i + 5] = size * tall;
    to[i + 12] = where.x;
    to[i + 13] = where.y;
    to[i + 14] = where.z;
    to[i + 15] = 1;
  }

  /** Sends the picture to the graphics chip. */
  drawn() {
    const { skin, beads, rings } = this;
    skin.visible = rings > 1;
    beads.visible = beads.count > 0;
    skin.geometry.setDrawRange(0, Math.max(0, rings - 1) * SIDES * 6);
    this.points.needsUpdate = this.normals.needsUpdate = skin.visible;
    beads.instanceMatrix.needsUpdate = beads.visible;
  }

  private slice(i: number) { return this.slices[(this.first + i) % SLICES]; }

  /** A stream lies on the lip, so its middle is half its thickness above it. */
  private lift({ crest, lip, velocity, flat }: Jet) {
    if (crest.equals(lip)) return;
    const speed = velocity.length(), level = way.copy(velocity).setY(0).length() || 1, thick = (this.thread(this.flow, speed) / Math.sqrt(flat)) * this.unit;
    way.set((-velocity.y * velocity.x) / level, level, (-velocity.y * velocity.z) / level);
    lip.addScaledVector(way, thick / speed);
  }

  /** Cuts the next slice off a running stream. It took `took` seconds to leave, `age` seconds ago. */
  private cutSlice(jet: Jet, volume: number, age: number, took: number, caught?: boolean) {
    this.pending = 0;
    const last = this.length ? this.slice(this.length - 1).count : 0, slice = this.push(jet.lip, jet.velocity, volume, age);
    slice.flow = this.flow;
    slice.flat = jet.flat;
    slice.joined = this.begun;
    slice.caught = caught;
    const speed = jet.velocity.length() / this.unit, rate = (this.flow * 1e-6) / Math.PI;
    const broken = (speed ** 1.75 + BREAK * rate ** 0.75) ** (1 / 1.75);
    slice.breaks = (broken - speed) / GRAVITY;
    slice.beat = broken ** 1.5 / (WAVE * Math.sqrt(rate));
    slice.count = last + slice.beat * took;
    this.begun = true;
  }

  private push(from: Vector3, velocity: Vector3, volume: number, age: number) {
    // More than a second of liquid in the air. What does not get a slice of its own joins the last one.
    const full = this.length === SLICES, slice = this.slice(full ? SLICES - 1 : this.length);
    if (!full) {
      this.length++;
      slice.volume = 0;
    }
    slice.from.copy(from);
    slice.velocity.copy(velocity);
    slice.volume += volume;
    slice.age = age;
    slice.start = slice.flow = 0;
    slice.joined = false;
    slice.caught = undefined;
    return slice;
  }

  /** Age at which a slice has fallen to a world height. */
  private reach({ from, velocity, start }: Slice, height: number) {
    const pull = GRAVITY * this.unit;
    return start + Math.max(0, (velocity.y + Math.sqrt(Math.max(0, velocity.y ** 2 + 2 * pull * (from.y - height)))) / pull);
  }

  /** Whether a slice falls into the vessel. That is settled as it passes the mouth. */
  private enters(slice: Slice, target: Vessel) {
    if (slice.caught !== undefined) return slice.caught;
    const when = this.reach(slice, target.getMouth(mouth).y);
    this.fly(slice, when);
    const caught = target.catches(at);
    if (slice.age >= when) slice.caught = caught;
    return caught;
  }

  /** Puts a slice's place in `at` and its velocity in `way`, as if nothing were in the way. */
  private fly({ from, velocity, start }: Slice, age: number) {
    const time = age - start, gained = GRAVITY * this.unit * time;
    way.copy(velocity).setY(velocity.y - gained);
    at.copy(from).addScaledVector(velocity, time);
    at.y -= (gained * time) / 2;
  }

  /** The same, but it stays off the glass. Returns whether that moved it. */
  private place(slice: Slice, age: number, target: Vessel) {
    const caught = this.enters(slice, target);
    this.fly(slice, age);
    return target.hug(at, caught, slice.flow ? this.thread(slice.flow, way.length()) : ballRadius(slice.volume));
  }

  /** A slice that meets the glass runs straight down it, and no longer breaks up. */
  private touch(slice: Slice, target: Vessel) {
    if (!this.place(slice, slice.age, target)) return;
    slice.from.copy(at);
    slice.velocity.set(0, way.y, 0);
    slice.start = slice.age;
    slice.breaks = 1e3;
  }

  /** Radius in metres of a stream with this flow and world speed. It thins as it speeds up. */
  private thread(flow: number, speed: number) {
    return Math.sqrt((flow * 1e-6 * this.unit) / (Math.PI * Math.max(speed, 0.02 * this.unit)));
  }

  private drawHanging({ lip, tip }: Jet, volume: number, full: number) {
    // The cap of a ball that has this volume and sits on the tip.
    const q = (3e-6 * volume) / Math.PI, root = Math.sqrt(q * q + tip ** 6), tall = Math.cbrt(q + root) + Math.cbrt(q - root);
    const ball = (tip * tip + tall * tall) / (2 * tall), middle = tall - ball, start = Math.acos(middle / ball);
    // It sags as it fills, and necks just before it falls.
    const share = volume / full, neck = smooth(0.7, 1, share), stretch = 1 + 0.15 * share * share + 0.3 * neck;
    way.set(0, -1, 0);
    for (let i = 0; i < HANGING; i++) {
      const turn = start + ((Math.PI - start) * i) / (HANGING - 1), down = middle - ball * Math.cos(turn);
      const radius = ball * Math.sin(turn) * (1 - 0.6 * neck * Math.exp(-(((down / tall - 0.16) / 0.13) ** 2)));
      at.copy(lip);
      at.y -= down * stretch * this.unit;
      this.ring(radius, radius, -Math.cos(turn));
    }
  }

  /** Draws the start of a running stream: over the rim, down the lip and off. */
  private drawLip({ crest, lip, velocity, flat }: Jet) {
    const speed = velocity.length(), thread = this.thread(this.flow, speed), wide = Math.sqrt(flat);
    if (!crest.equals(lip)) {
      // On the rim it lies wider and has only the level part of its speed. It begins as a flat tongue in the liquid inside.
      way.copy(velocity).setY(0);
      const level = way.length(), slow = this.thread(this.flow, level), over = wide * 1.3;
      // Half the depth of a full weir, which is 3/2 v²/g at its middle.
      const thick = Math.min(slow / over, (0.75 * level * level) / (GRAVITY * this.unit * this.unit));
      const took = (2 * crest.distanceTo(lip)) / (level + speed);
      at.copy(crest).addScaledVector(way, (-3 * thick * this.unit) / level);
      at.y += thick * this.unit;
      this.ring(slow * over, 0, 0);
      at.copy(crest);
      at.y += thick * this.unit;
      way.copy(velocity).setY(0);
      this.remember(-took, slow * over, thick);
      this.ring(slow * over, thick, 0);
      at.copy(lip);
      way.copy(velocity);
      this.drawBetween(12, took, thread * wide, thread / wide);
    }
    at.copy(lip);
    way.copy(velocity);
    this.remember(0, thread * wide, thread / wide);
    this.ring(thread * wide, thread / wide, 0);
    if (!this.begun) this.cap(thread);
  }

  private drawDrop(slice: Slice, target: Vessel) {
    this.place(slice, slice.age, target);
    const radius = ballRadius(slice.volume), wobble = Math.sqrt((8 * TENSION) / radius ** 3);
    this.bead(at, radius, 1 + 0.25 * Math.exp(-slice.age / ROUNDING) * Math.cos(wobble * slice.age));
  }

  private drawSlice(slice: Slice, target: Vessel, newer: Slice | undefined, followed: boolean, oldest: boolean) {
    const { age, joined } = slice;
    this.place(slice, age, target);
    if (followed) this.drawTo(slice, age, newer);
    else {
      this.remember(age, 0, 0);
      this.ring(0, 0, 0);
    }
    if (!joined) this.cap(this.thread(slice.flow, way.length()) * this.whole(slice, age));
    // The slice before it has landed, so this one reaches down to the surface.
    else if (oldest) {
      this.place(slice, this.end, target);
      at.lerp(this.mark, Math.min(1, (this.end - age) / STEP));
      this.drawTo(slice, this.end, slice);
    }
  }

  /** Draws the thread on to `at`. The liquid since the last ring belongs to `owner`, and turns into drops where it breaks. */
  private drawTo(slice: Slice, age: number, owner?: Slice) {
    const { last } = this, radius = this.thread(slice.flow, way.length()) * this.whole(slice, age);
    const spread = Math.sqrt(1 + (slice.flat - 1) * Math.exp(-age / ROUNDING)), wide = radius * spread, thick = radius / spread, took = age - last.age;
    this.drawBetween(2, took, wide, thick);
    if (owner && age > BREAKING * owner.breaks) {
      const size = ballRadius(owner.flow / owner.beat);
      for (let n = Math.floor(owner.count), share; (share = (owner.count - n) / (owner.beat * took)) < 1; n--) {
        this.between(share, took);
        this.bead(at, size * Math.cbrt(1 - this.whole(owner, last.age + share * took) ** 2));
      }
    }
    at.copy(now);
    way.copy(pace);
    this.remember(age, wide, thick);
    this.ring(wide, thick, 0);
  }

  /** Rounds the way from the last ring to the next one, which goes at `at`, by cutting it into `parts`. */
  private drawBetween(parts: number, took: number, wide: number, thick: number) {
    const { last } = this;
    now.copy(at);
    pace.copy(way);
    for (let i = 1; i < parts; i++) {
      const share = i / parts;
      this.between(share, took);
      way.lerpVectors(last.way, pace, share);
      this.ring(last.wide + (wide - last.wide) * share, last.thick + (thick - last.thick) * share, 0);
    }
  }

  /** Puts `at` a `share` of the way from the last ring to `now`, on the curve that fits the speed at both. */
  private between(share: number, took: number) {
    const { last } = this, s = share, t = 1 - share;
    at.copy(last.at).multiplyScalar(t * t * (1 + 2 * s)).addScaledVector(now, s * s * (3 - 2 * s));
    at.addScaledVector(last.way, s * t * t * took).addScaledVector(pace, -s * s * t * took);
  }

  /** Notes the ring that is about to be drawn, for the one after it. */
  private remember(age: number, wide: number, thick: number) {
    const { last } = this;
    last.at.copy(at);
    last.way.copy(way);
    last.age = age;
    last.wide = wide;
    last.thick = thick;
  }

  /** How much of a thread's radius is left as it breaks into drops, from 1 to 0. */
  private whole({ breaks }: Slice, age: number) { return Math.sqrt(1 - smooth(BREAKING * breaks, breaks, age)); }

  /** Closes a stream at `at` with a round head. */
  private cap(radius: number) {
    this.bead(at, radius * 1.25);
    this.ring(0, 0, 0);
  }

  /** Adds a ring round `at`, square to `way`, `wide` and `thick` metres from its middle. `lean` tips its normals along `way`. */
  private ring(wide: number, thick: number, lean: number) {
    if (this.rings === RINGS) return;
    const { side, unit } = this, points = this.points.array, normals = this.normals.array, flat = Math.sqrt(1 - lean * lean);
    way.normalize();
    across.crossVectors(side, way).normalize();
    for (let i = 0, to = this.rings++ * SIDES * 3; i < SIDES; i++, to += 3) {
      const a = COS[i] * wide * unit, b = SIN[i] * thick * unit;
      points[to] = at.x + side.x * a + across.x * b;
      points[to + 1] = at.y + side.y * a + across.y * b;
      points[to + 2] = at.z + side.z * a + across.z * b;
      const u = COS[i] * (thick || 1), v = SIN[i] * (wide || 1), k = flat / Math.sqrt(u * u + v * v);
      normals[to] = (side.x * u + across.x * v) * k + way.x * lean;
      normals[to + 1] = (side.y * u + across.y * v) * k + way.y * lean;
      normals[to + 2] = (side.z * u + across.z * v) * k + way.z * lean;
    }
  }
}
