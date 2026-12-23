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
/** Rings that draw a hanging drop, and that close the head of a stream. */
const HANGING = 16;
const HEAD = 5;
/** The most that shows of what runs over a rim, in cm³ per second. */
const RUNS_OVER = 8;
/** The turn from one ring to the next, in radians. */
const TURN = 0.07;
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

/** A place on the way of a stream, with half its width and thickness in metres. */
const newBend = () => ({ at: new Vector3(), way: new Vector3(), age: 0, wide: 0, thick: 0, slice: undefined as Slice | undefined });
type Bend = ReturnType<typeof newBend>;

/** Hears of everything that arrives below. `speed` is in m/s. */
type Landed = (volume: number, whole: boolean, caught: boolean, at: Vector3, speed: number) => void;

const at = new Vector3(), way = new Vector3(), across = new Vector3(), mouth = new Vector3(), foot = new Vector3(), lean = new Vector3();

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
  /** The stream that is being drawn, from the top down. */
  private readonly path = Array.from({ length: SLICES + 3 }, newBend);
  private bends = 0;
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
  /** The plane of the mouth that a stream leaves, by a point on it and the way out. The slant of the cut there fades over a length. */
  private readonly cut = { at: new Vector3(), out: new Vector3(), slant: 0, length: 1 };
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
    // A full vessel runs over all round. What shows of that is a little at the lip.
    this.flow = Math.min(volume / seconds, caught === false ? RUNS_OVER : Infinity);
    this.lift(jet);
    const made = Math.floor(this.clock / STEP), share = this.pending / made;
    this.clock -= made * STEP;
    for (let i = made; i--;) this.cutSlice(jet, share, this.clock + i * STEP, STEP, caught);
  }

  /** Ends the stream. Its tail falls after the rest. */
  stop(jet: Jet) {
    if (this.pending) {
      this.lift(jet);
      this.cutSlice(jet, this.pending, 0, this.clock);
    }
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
    this.rings = this.beads.count = this.bends = 0;
    if (hanging) this.drawHanging(jet, hanging, full);
    if (this.flow) {
      this.leave(jet);
      if (!this.begun) this.drawPath(true);
    }
    for (let i = this.length - 1; i >= 0; i--) {
      const slice = this.slice(i), { age, joined } = slice, followed = this.bends > 0;
      this.place(slice, age, target);
      if (!followed && !joined) this.drawDrop(slice);
      else {
        this.follow(slice, age, followed ? 1 : 0);
        if (joined && !i) {
          // The slice before it has landed, so this one reaches down to the surface.
          this.place(slice, this.end, target);
          at.lerp(this.mark, Math.min(1, (this.end - age) / STEP));
          this.follow(slice, this.end, 1);
        }
        if (!joined || !i) this.drawPath(!joined);
      }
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
    const { side, cut: { at: edge, out } } = this, speed = velocity.length(), level = way.copy(velocity).setY(0).length();
    if (level > 0.01 * speed) side.set(velocity.z, 0, -velocity.x).normalize();
    out.subVectors(lip, edge.copy(crest)).cross(side).normalize();
    if (!out.lengthSq()) return;
    way.crossVectors(velocity, side);
    lip.addScaledVector(way, (Math.min(this.thread(this.flow, speed) / Math.sqrt(flat), this.room(velocity)) * this.unit) / speed);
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
  private fly({ from, velocity, start }: Pick<Slice, "from" | "velocity" | "start">, age: number) {
    const time = age - start, gained = GRAVITY * this.unit * time;
    way.copy(velocity).setY(velocity.y - gained);
    at.copy(from).addScaledVector(velocity, time);
    at.y -= (gained * time) / 2;
  }

  /** The same, but it stays off the glass. Returns whether that moved it. */
  private place(slice: Slice, age: number, target: Vessel) {
    const caught = this.enters(slice, target), { start } = slice, top = this.reach(slice, target.getMouth(mouth).y - 1e-6 * this.unit);
    lean.set(0, 0, 0);
    if (age < top) {
      // On its way down it leans over to where it fits past the rim.
      this.fly(slice, top);
      lean.copy(at);
      this.avoid(slice, caught, target);
      lean.subVectors(at, lean).multiplyScalar(((age - start) / (top - start)) ** 2);
    }
    this.fly(slice, age);
    at.add(lean);
    return this.avoid(slice, caught, target);
  }

  /** Moves `at` off the glass by the radius that a slice has there. */
  private avoid({ flow, volume }: Slice, caught: boolean, target: Vessel) {
    return target.hug(at, caught, flow ? this.thread(flow, way.length()) : ballRadius(volume));
  }

  /** A slice that meets the glass runs straight down it, and no longer breaks up. */
  private touch(slice: Slice, target: Vessel) {
    if (!this.place(slice, slice.age, target)) return;
    slice.from.copy(at);
    slice.velocity.set(0, -way.length(), 0);
    slice.start = slice.age;
    slice.breaks = 1e3;
  }

  /** Radius in metres of a stream with this flow and world speed. It thins as it speeds up. */
  private thread(flow: number, speed: number) {
    return Math.sqrt((flow * 1e-6 * this.unit) / (Math.PI * Math.max(speed, 0.02 * this.unit)));
  }

  /** The most that half its thickness can be, in metres. A sheet thicker than the curve that it falls in would cross itself. */
  private room({ x, y, z }: Vector3) {
    const level = x * x + z * z;
    return (level + y * y) ** 1.5 / (GRAVITY * this.unit ** 2 * Math.sqrt(level));
  }

  private drawHanging({ lip, tip }: Jet, volume: number, full: number) {
    // The cap of a ball that has this volume and sits on the tip. A little liquid draws together into half a ball.
    const q = (3e-6 * volume) / Math.PI, wet = Math.min(tip, Math.cbrt(q / 2)), root = Math.sqrt(q * q + wet ** 6), tall = Math.cbrt(q + root) + Math.cbrt(q - root);
    const ball = (wet * wet + tall * tall) / (2 * tall), middle = tall - ball, start = Math.acos(middle / ball);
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

  private drawDrop({ age, volume }: Slice) {
    const radius = ballRadius(volume), wobble = Math.sqrt((8 * TENSION) / radius ** 3);
    this.bead(at, radius, 1 + 0.25 * Math.exp(-age / ROUNDING) * Math.cos(wobble * age));
  }

  /** Begins the path of a running stream. It is falling already, so its fall is followed back to the plane of the mouth. */
  private leave({ lip, velocity, flat }: Jet) {
    const { cut, unit } = this, { out } = cut, pull = GRAVITY * unit, off = way.subVectors(lip, cut.at).dot(out), pace = velocity.dot(out);
    const age = off > 0 ? Math.max(velocity.y / pull, (-2 * off) / (pace + Math.sqrt(Math.max(0, pace * pace + 2 * pull * out.y * off)))) : 0;
    this.fly({ from: lip, velocity, start: 0 }, age);
    // It spreads across the mouth.
    const thread = this.thread(this.flow, way.length()), wide = Math.sqrt(flat) * (age ? 1.3 : 1);
    this.bend(age, thread * wide, thread / wide);
    cut.at.copy(at);
    // What runs up over a lip never passes that plane, so it starts square.
    const through = way.dot(out);
    cut.slant = through > 0 ? across.crossVectors(this.side, way).dot(out) / Math.max(0.3 * way.length(), through) : 0;
    // Any shorter, and the lower side would fold back.
    cut.length = 3 * Math.abs(cut.slant) * (thread / wide) * unit;
  }

  /** Leads the path on to a slice, which is in `at`. */
  private follow(slice: Slice, age: number, share: number) {
    const radius = share * this.thread(slice.flow, way.length()) * this.whole(slice, age), spread = Math.sqrt(1 + (slice.flat - 1) * Math.exp(-age / ROUNDING));
    this.bend(age, radius * spread, radius / spread, slice);
  }

  private bend(age: number, wide: number, thick: number, slice?: Slice) {
    const bend = this.path[this.bends++];
    bend.at.copy(at);
    bend.way.copy(way);
    bend.age = age;
    bend.wide = wide;
    bend.thick = Math.min(thick, this.room(way));
    bend.slice = slice;
  }

  /** Draws the path, with a round head if it has not landed, and makes room for the next one. */
  private drawPath(headed: boolean) {
    const { path, bends } = this, end = path[bends - 1];
    // A free fall is even sideways, so a step towards the line between both neighbours moves nothing but corners.
    for (let round = 0; round < 2; round++) for (let i = 1; i < bends - 1; i++) {
      const { at: from, age: start } = path[i - 1], { at: spot, age } = path[i], { at: to, age: stop } = path[i + 1], share = (age - start) / (stop - start);
      spot.x += (from.x + (to.x - from.x) * share - spot.x) / 2;
      spot.z += (from.z + (to.z - from.z) * share - spot.z) / 2;
    }
    at.copy(path[0].at);
    way.copy(path[0].way);
    this.ring(path[0].wide, path[0].thick, 0);
    for (let i = 1; i < bends; i++) {
      const from = path[i - 1], bend = path[i], to = path[Math.min(i + 1, bends - 1)], took = to.age - from.age || 1;
      bend.way.x = (to.at.x - from.at.x) / took;
      bend.way.z = (to.at.z - from.at.z) / took;
      this.drawTo(from, bend);
    }
    if (headed) for (let i = 1; i <= HEAD; i++) {
      const turn = (Math.PI / 2 / HEAD) * i;
      way.copy(end.way).normalize();
      at.copy(end.at).addScaledVector(way, Math.sin(turn) * end.wide * this.unit);
      this.ring(end.wide * Math.cos(turn), end.thick * Math.cos(turn), Math.sin(turn));
    }
    this.bends = 0;
    this.cut.slant = 0;
  }

  /** Draws the thread between two bends, and the drops that it turns into where it breaks. */
  private drawTo(from: Bend, to: Bend) {
    const { slice, age } = from, took = to.age - age, turn = Math.max(1e-6, from.way.angleTo(to.way)), parts = Math.max(2, Math.ceil(turn / TURN));
    if (slice && to.age > BREAKING * slice.breaks) {
      const size = ballRadius(slice.flow / slice.beat);
      for (let n = Math.floor(slice.count), share; (share = (slice.count - n) / (slice.beat * took)) < 1; n--) {
        this.between(from, to, share);
        this.bead(at, size * Math.cbrt(1 - this.whole(slice, age + share * took) ** 2));
      }
    }
    // A slow stream turns most at the start, so the rings are even in angle and not in time.
    const slow = from.way.length(), fast = to.way.length();
    for (let i = 1; i <= parts; i++) {
      const near = slow * Math.sin((turn * i) / parts), share = near / (near + fast * Math.sin(turn * (1 - i / parts)));
      this.between(from, to, share);
      this.ring(from.wide + (to.wide - from.wide) * share, from.thick + (to.thick - from.thick) * share, 0);
    }
  }

  /** Sets `at` and `way` a `share` of the way from one bend to the next, on the curve that fits the speed at both. */
  private between(from: Bend, to: Bend, share: number) {
    const s = share, t = 1 - share, took = to.age - from.age;
    at.copy(from.at).multiplyScalar(t * t * (1 + 2 * s)).addScaledVector(to.at, s * s * (3 - 2 * s));
    at.addScaledVector(from.way, s * t * t * took).addScaledVector(to.way, -s * s * t * took);
    way.lerpVectors(from.way, to.way, share);
  }

  /** How much of a thread's radius is left as it breaks into drops, from 1 to 0. */
  private whole({ breaks }: Slice, age: number) { return Math.sqrt(1 - smooth(BREAKING * breaks, breaks, age)); }

  /** Adds a ring round `at`, square to `way`, `wide` and `thick` metres from its middle. `lean` tips its normals along `way`. */
  private ring(wide: number, thick: number, lean: number) {
    if (this.rings === RINGS) return;
    const { side, unit, cut } = this, points = this.points.array, normals = this.normals.array, flat = Math.sqrt(1 - lean * lean);
    way.normalize();
    across.crossVectors(side, way).normalize();
    const slip = cut.slant && cut.slant * Math.max(0, 1 - at.distanceTo(cut.at) / cut.length);
    for (let i = 0, to = this.rings++ * SIDES * 3; i < SIDES; i++, to += 3) {
      const a = COS[i] * wide * unit, b = SIN[i] * thick * unit;
      points[to] = at.x + side.x * a + (across.x - way.x * slip) * b;
      points[to + 1] = at.y + side.y * a + (across.y - way.y * slip) * b;
      points[to + 2] = at.z + side.z * a + (across.z - way.z * slip) * b;
      const u = COS[i] * (thick || 1), v = SIN[i] * (wide || 1), k = flat / Math.sqrt(u * u + v * v);
      normals[to] = (side.x * u + across.x * v) * k + way.x * lean;
      normals[to + 1] = (side.y * u + across.y * v) * k + way.y * lean;
      normals[to + 2] = (side.z * u + across.z * v) * k + way.z * lean;
    }
  }
}
