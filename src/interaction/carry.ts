import { Euler, MathUtils, Quaternion, Vector3 } from "three";
import { TipVessel } from "../tip-vessel.ts";
import type { Jet, Vessel } from "../vessel.ts";
import { GRAVITY } from "../water.ts";
import { Ground, holderOf } from "./ground.ts";
import { Outline } from "./outline.ts";
import { Spring } from "./spring.ts";

/** How far a vessel comes off the bench in the hand, and how far its lip stays above a mouth, in metres. */
const LIFT = 0.012;
/** Room kept between two vessels, in metres. */
const GAP = 0.004;
/** The most it leans with speed, and the most it tips, in radians. */
const LEAN = 0.12;
const MOST = 2;
/** What stands this far off the bench and all surfaces, in metres, is held some other way. It goes back there from this close. */
const OFF = 0.002;
const HOME = 0.02;
/** Less tilt than this counts as upright. */
const UPRIGHT = 0.12;
/** Fastest flow that a hand asks for, in cm³ per second, and the radius in metres of a mouth that gets it. Narrower ones get less. */
const FULL = 40;
const WIDE = 0.015;
/** Share of the pull that brings the liquid up to the lip. The rest sets the flow. */
const READY = 0.25;

const UP = new Vector3(0, 1, 0);

/** What a carried vessel has to know about its surroundings. */
export interface Room {
  /** World height of the bench. */
  bench: number;
  vessels: Vessel[];
  /** To the right on screen, level with the bench. */
  right: Vector3;
  /** The reader asked for less motion. */
  calm: boolean;
}

interface Neighbour { vessel: Vessel; at: Vector3; shape: Outline }

const placeOf = (vessel: Vessel) => vessel.getWorldPosition(new Vector3());
/** The short way round from one angle to another. */
const turn = (from: number, to: number) => MathUtils.euclideanModulo(to - from + Math.PI, Math.PI * 2) - Math.PI;

/** Distance and direction over the bench, leaving height out. */
const level = (a: Vector3, b: Vector3) => Math.hypot(a.x - b.x, a.z - b.z);
const out = (at: Vector3, from: Vector3) => (level(at, from) ? new Vector3(at.x - from.x, 0, at.z - from.z).normalize() : new Vector3(1, 0, 0));

/** One vessel in the hand, from the moment it is taken until it stands on the bench again. */
export class Carry {
  readonly vessel: Vessel;
  outline: Outline;
  /** Where the hand wants its origin while it is not over another vessel. */
  readonly want = new Vector3();
  held = false;
  /** The vessel the hand wants to pour into, and the one this is over now. */
  aim?: Vessel;
  over?: Vessel;
  /** Its lip is in place, so it can tip. */
  ready = false;
  /** Its lip is where it should be right now. Nothing pours while it is not. */
  private steady = false;
  /** How far the hand pulls to tip it, from 0 to 1. */
  pull = 0;
  /** Where it stands once it is let go. */
  landing: Vector3;
  landed = false;

  private readonly x: Spring;
  private readonly y: Spring;
  private readonly z: Spring;
  private readonly yaw: Spring;
  private readonly tilt: Spring;
  private readonly leanX = new Spring(0);
  private readonly leanZ = new Spring(0);
  private readonly facing: number;
  private readonly ground: Ground;
  /** Where it was held some other way, such as in a rack, by a clamp or on a shelf. */
  private readonly home?: Vector3;
  /** It is down in a hole of its gear, so it can only go straight up. */
  boxed = false;
  /** Vessels it stood inside of when it was taken, such as a flask round the jet of a burette. */
  private readonly inside: Vessel[];
  /** From the vessel below towards this one. */
  private readonly away = new Vector3();
  /** Extra height that keeps it clear of what stands beside it, however far it tips. */
  private raise = 0;
  private wedged = false;
  /** Where it was meant to be over the mouth one step ago, and how far aside of that it had to stay. */
  private pose?: Vector3;
  private back = 0;
  private readonly jet: Jet = { crest: new Vector3(), lip: new Vector3(), velocity: new Vector3(), flat: 1, tip: 0, clings: false };

  constructor(vessel: Vessel, room: Room) {
    this.vessel = vessel;
    this.outline = new Outline(vessel);
    const at = placeOf(vessel), turned = new Euler().setFromQuaternion(vessel.getWorldQuaternion(new Quaternion()), "YZX");
    [this.x, this.y, this.z, this.yaw, this.tilt] = [at.x, at.y, at.z, turned.y, turned.z].map((value) => new Spring(value));
    this.facing = turned.y;
    this.landing = at.clone();
    this.ground = new Ground(vessel, room.bench);
    const off = (at.y - this.ground.floor(this.outline, at)) / this.outline.unit;
    if (Math.abs(off) > OFF) this.home = at;
    this.boxed = off < -OFF;
    this.inside = [];
    this.inside = this.neighbours(room).filter((near) => this.short(near, this.y.value) > 0).map((near) => near.vessel);
  }

  /** Takes it in the hand where it is now. */
  take(bench: number) {
    this.held = true;
    this.pull = 0;
    this.follow(placeOf(this.vessel), bench);
  }

  /** Tells it where the hand would have its origin, before the lift off the bench. */
  follow(at: Vector3, bench: number) {
    this.want.copy(at).setY(Math.max(at.y, bench - this.outline.bottom) + LIFT * this.outline.unit);
  }

  /** Where the hand has it, clear of what is below. */
  get goal() {
    const { want } = this;
    return this.boxed && !this.leaves(want) ? want : want.clone().setY(Math.max(want.y, this.skim));
  }

  /** The hand has not left the rack, clamp or shelf yet. Let go there, it goes back. */
  get atHome() {
    const { want, home, outline: { unit } } = this;
    return !!home && level(want, home) < HOME * unit && want.y > home.y - HOME * unit;
  }

  /** How high the hand lifts it off what is below. */
  get lifted() { return this.goal.y - this.ground.floor(this.outline, this.want); }

  /** Moves the hand by `way`, just above what is there. */
  shift(way: Vector3) {
    this.want.add(way);
    this.want.y = this.skim;
  }

  private get skim() { return this.ground.floor(this.outline, this.want) + LIFT * this.outline.unit; }

  /** Whether the way to a place leads out of the hole it is in. */
  private leaves(to: Vector3) { return level(to, this.home!) > (HOME / 4) * this.outline.unit; }

  letGo() {
    this.held = false;
    // From over another vessel it goes down beside it, and from anywhere else to where the hand was.
    if (this.aim) this.want.set(this.x.value, this.y.value, this.z.value);
    this.aim = undefined;
  }

  update(seconds: number, room: Room) {
    // A stopper may have come out.
    this.outline = new Outline(this.vessel);
    const { vessel, outline: { unit, bottom }, x, y, z, yaw, tilt } = this, near = this.neighbours(room);
    // A full vessel is slower to follow.
    const rate = room.calm ? 60 : 30 / (1 + (0.6 * vessel.volume) / vessel.capacity), before = new Vector3(x.value, y.value, z.value), rest = room.bench - bottom;
    if (this.over !== this.aim) {
      // It stands up before it leaves, so nothing is spilt.
      this.ready = false;
      if (tilt.value < UPRIGHT) this.reach(room, near);
    }
    tilt.toward(this.ready ? this.tiltFor(this.steady ? this.pull : Math.min(this.pull, READY)) : 0, room.calm ? 40 : this.ready ? 18 : 25, seconds);

    let to: Vector3, facing = this.facing, fall = 1;
    if (this.over) {
      facing = this.heading;
      const lip = this.lipOver(this.over, tilt.value, room.bench), aside = this.aside(lip, this.over), sudden = Math.abs(aside - this.back) > 0.01 * unit;
      to = lip.addScaledVector(this.away, aside);
      // The lip stays put while the rest swings round it. A sudden step sideways, past an edge below, is left to the springs.
      if (this.pose) for (const axis of ["x", "y", "z"] as const) this[axis].value += to[axis] - this.pose[axis] - (sudden ? (aside - this.back) * this.away[axis] : 0);
      // It waits for that, or it would pour on the way.
      if (this.pose && sudden) tilt.stopAt(tilt.value);
      this.pose = to;
      this.back = aside;
      this.steady = Math.hypot(x.value - to.x, y.value - to.y, z.value - to.z) < 0.005 * unit;
      this.ready ||= this.steady && this.over === this.aim;
    } else {
      this.landing = this.free(near);
      to = this.held ? this.goal : this.landing;
      if (!this.held) fall = 0.5;
    }
    const next = this.ready ? to : this.ground.around(this.outline, before, to);
    x.toward(next.x, rate, seconds);
    y.toward(this.ready ? to.y : this.hop(to, near), rate * fall, seconds);
    z.toward(next.z, rate, seconds);
    yaw.toward(yaw.value + turn(yaw.value, facing), rate / 2, seconds);
    if (this.home) this.climb(to, this.home);
    if (!this.boxed && !this.ready && tilt.value < UPRIGHT) this.keepClear(near, before);
    if (y.value < rest) y.stopAt(rest);

    const speed = Math.hypot(x.speed, z.speed) / unit;
    const most = room.calm || this.over ? 0 : Math.min(LEAN, 1 - vessel.volume / vessel.capacity);
    const share = speed ? Math.min(0.16, most / speed) / unit : 0;
    this.leanX.toward(x.speed * share, 14, seconds);
    this.leanZ.toward(z.speed * share, 14, seconds);

    this.landed = !this.held && !this.over && Math.abs(y.value - this.landing.y) < 1e-4 * unit && speed < 2e-3 && Math.abs(turn(yaw.value, facing)) < 2e-3;
    if (this.landed) {
      y.stopAt(this.landing.y);
      yaw.stopAt(facing);
      for (const spring of [tilt, this.leanX, this.leanZ]) spring.stopAt(0);
    }
    this.place();
  }

  /** Hands it to the gear that it stands on, so that it goes along with it and its shadow falls there. */
  settle() {
    const { vessel, landing } = this, holder = holderOf(vessel);
    if (landing === this.home) return;
    const gear = this.ground.carrier(this.outline, landing) || undefined;
    let last = holder;
    while (last && holderOf(last)) last = holderOf(last);
    if (gear !== (holder ?? undefined)) (gear ?? last?.parent)?.attach(vessel);
  }

  /** Straight up out of a hole, and straight down into it again. */
  private climb(to: Vector3, home: Vector3) {
    const { x, y, z, ground, outline } = this, top = ground.floor(outline, home), down = to === home;
    if (home.y > top) return;
    if (this.boxed || (down && level(new Vector3(x.value, 0, z.value), home) < 1e-3 * outline.unit)) {
      x.stopAt(home.x);
      z.stopAt(home.z);
      this.boxed = down || y.value < top;
    }
  }

  private neighbours({ vessels }: Room): Neighbour[] {
    return vessels.filter((other) => other !== this.vessel && !this.inside.includes(other))
      .map((vessel) => ({ vessel, at: placeOf(vessel), shape: new Outline(vessel) }));
  }

  /** The yaw that points its lip at the vessel below. */
  get heading() { return Math.atan2(-this.away.z, this.away.x); }

  /** Goes over the vessel it aims at, on the side it comes from. */
  private reach({ bench, right }: Room, near: Neighbour[]) {
    const over = this.over = this.aim;
    this.pose = undefined;
    if (!over) return;
    const { x, z } = placeOf(over), yaw = this.yaw.value, others = near.filter(({ vessel }) => vessel !== over && !(vessel instanceof TipVessel));
    this.away.copy(right).multiplyScalar((this.x.value - x) * right.x + (this.z.value - z) * right.z < 0 ? -1 : 1);
    this.raise = 0;
    this.yaw.value = this.heading;
    // Upright it may stand beside the mouth. Shortly before it pours its lip has to be over it, if need be from higher up.
    const below = near.filter(({ vessel }) => vessel === over);
    if (this.vessel.volume) for (let tilt = 0.9 * this.tiltFor(READY); tilt <= MOST; tilt += MOST / 16) this.raise += this.blocked(this.lipOver(over, tilt, bench), below);
    // Higher up it comes closer to the axis below, so what it needs is worked out twice.
    for (let step = 0; step < 18; step++) {
      const at = this.lipOver(over, (step % 9) * (MOST / 8), bench);
      at.addScaledVector(this.away, this.aside(at, over));
      this.raise += Math.max(this.blocked(at, others), this.sunk(at));
    }
    this.yaw.value = yaw;
  }

  /** How much higher it has to go at `at`, tipped as it is placed now, to clear all of `near`. */
  private blocked(at: Vector3, near: Neighbour[]) {
    const { axis } = this;
    let raise = 0;
    for (const { at: spot, shape } of near) for (const { height, radius } of this.outline.slices) {
      const middle = at.clone().addScaledVector(axis, height).sub(spot), gap = GAP * shape.unit;
      const low = middle.y - radius * Math.sqrt(Math.max(0, 1 - axis.y ** 2)) - gap, apart = Math.hypot(middle.x, middle.z) - radius - gap;
      if (shape.above(low) > apart) raise = Math.max(raise, shape.topAt(apart) - low);
    }
    return raise;
  }

  /** The same for the gear below. */
  private sunk(at: Vector3) {
    const { axis, outline: { slices, unit } } = this, lying = Math.sqrt(Math.max(0, 1 - axis.y ** 2)), gap = GAP * unit;
    return Math.max(...slices.map(({ height, radius }) => {
      const middle = at.clone().addScaledVector(axis, height);
      return this.ground.sunk(middle.setY(middle.y - radius * lying - gap), radius + gap);
    }));
  }

  /** Its long axis as it is placed now. */
  private get axis() { return UP.clone().applyQuaternion(this.vessel.getWorldQuaternion(new Quaternion())); }

  /** Where its origin goes at this tilt so that what it pours falls into the mouth of `below`. */
  private lipOver(below: Vessel, tilt: number, bench: number) {
    const { jet, vessel, away, outline: { slices, unit } } = this, base = placeOf(below), { top, mouth } = new Outline(below), rim = base.y + top;
    // When it stands quite upright, no side of the rim is the lowest.
    this.place(Math.max(tilt, 0.001), 0);
    const { axis } = this, lip = vessel.outlet.sub(placeOf(vessel)), lying = Math.sqrt(Math.max(0, 1 - axis.y ** 2));
    const low = Math.min(...slices.map(({ height, radius }) => height * axis.y - radius * lying));
    const height = Math.max(rim + LIFT * unit, bench + LIFT * unit - low + lip.y) + this.raise;
    // The faster it pours the further back it stays, so that the stream goes down the middle of the mouth.
    vessel.aim(jet);
    const { velocity } = jet, pull = GRAVITY * unit, flight = (velocity.y + Math.sqrt(velocity.y ** 2 + 2 * pull * (height - rim))) / pull;
    return base.addScaledVector(away, Math.max(0.4 * mouth, -velocity.dot(away) * flight)).sub(lip).setY(height - lip.y);
  }

  /** How far back from `at` it has to stay clear of the glass below. */
  private aside(at: Vector3, below: Vessel) {
    const { away, axis, outline: { slices, unit } } = this, base = placeOf(below), shape = new Outline(below), lying = Math.sqrt(Math.max(0, 1 - axis.y ** 2));
    let out = 0;
    for (const { height, radius } of slices) {
      const middle = at.clone().addScaledVector(axis, height).sub(base), wide = shape.above(middle.y - radius * lying - GAP * unit);
      if (wide) out = Math.max(out, wide + GAP * unit + radius * Math.abs(axis.y) - middle.dot(away));
    }
    return out;
  }

  /** The tilt that a pull asks for. It is found by trying, as the flow only grows with the tilt. */
  private tiltFor(pull: number) {
    if (!pull || !this.vessel.volume) return MOST * pull;
    const { mouth, unit } = new Outline(this.over!), flow = FULL * Math.min(1, mouth / unit / WIDE) ** 2 * Math.max(0, (pull - READY) / (1 - READY)) ** 2.2;
    let low = 0, high = MOST;
    for (let i = 0; i < 16; i++) {
      const middle = (low + high) / 2;
      this.place(middle, 0);
      if (this.vessel.outflow > flow) high = middle;
      else low = middle;
    }
    return low * Math.min(1, pull / READY);
  }

  /** The nearest place with room for it, on the bench or on gear. */
  private free(near: Neighbour[]) {
    const { ground, outline, want, home } = this, { unit } = outline;
    if (home && this.atHome && !near.some(({ at, shape }) => outline.spacing(shape, home.y - at.y) > level(home, at))) return home;
    // It has to come straight down there, so its widest part may meet any part of the other one that is higher.
    const gaps = new Map<number, number[]>(), measure = (y: number) => near.map(({ at, shape }) => {
      const meets = outline.slices.map(({ height, radius }) => (shape.above(y + height - at.y) && radius + shape.above(y + height - at.y)));
      return Math.max(...meets) + GAP * shape.unit;
    });
    /** The other vessel that is in the way, and how far to go. */
    const blocked = (spot: Vector3) => {
      const y = spot.y = ground.floor(outline, spot), apart = gaps.get(y) ?? measure(y);
      gaps.set(y, apart);
      const i = near.findIndex(({ at }, i) => level(spot, at) < apart[i] - 1e-6);
      return i < 0 ? undefined : out(spot, near[i].at).multiplyScalar(apart[i] - level(spot, near[i].at));
    };
    let spot = ground.settle(outline, want);
    for (let round = 0, way = blocked(spot); way && round < 8; round++, way = blocked(spot)) spot = ground.settle(outline, spot.add(way));
    // Shoved to and fro between two others, so look round about.
    const taken = () => blocked(spot) || ground.carrier(outline, spot) === false;
    for (let far = 0.01; taken() && far < 1; far += 0.01) {
      for (let turned = 0; taken() && turned < Math.PI * 2; turned += Math.PI / 8) {
        spot.copy(want).add(new Vector3(Math.cos(turned), 0, Math.sin(turned)).multiplyScalar(far * unit));
      }
    }
    return spot;
  }

  /** The height to go to `to`, over whatever stands in the way or holds it wedged in. */
  private hop(to: Vector3, near: Neighbour[]) {
    const { x: { value: x }, z: { value: z }, outline } = this, dx = to.x - x, dz = to.z - z, far = dx * dx + dz * dz;
    let height = to.y;
    if (!this.boxed || this.leaves(to)) for (let share = 0; share < 1; share += 1 / 8) {
      const floor = this.ground.floor(outline, new Vector3(x + dx * share, 0, z + dz * share));
      if (floor > to.y + 1e-6) height = Math.max(height, floor + GAP * outline.unit);
    }
    for (const { vessel, at, shape } of near) {
      const along = far ? ((at.x - x) * dx + (at.z - z) * dz) / far : 0;
      if (vessel instanceof TipVessel) continue;
      const apart = along > 0 && along < 1 ? Math.hypot(x + dx * along - at.x, z + dz * along - at.z) : Infinity, sum = outline.width + shape.width;
      if (apart < (this.held ? 0.6 : 1) * sum || (this.wedged && Math.hypot(x - at.x, z - at.z) < sum)) height = Math.max(height, at.y + shape.top - outline.bottom + GAP * shape.unit);
    }
    return height;
  }

  /** How much closer it is to a neighbour than it may be when its origin is at `height`. */
  private short({ at, shape }: Neighbour, height: number) {
    return this.outline.spacing(shape, height - at.y) - Math.hypot(this.x.value - at.x, this.z.value - at.z);
  }

  /** Slides along its neighbours and the gear instead of going through them. `before` is where it was one step ago. */
  private keepClear(near: Neighbour[], before: Vector3) {
    const { x, y, z, ground, outline } = this, here = () => new Vector3(x.value, y.value, z.value);
    const meets = (limit = 1e-4) => near.find((other) => this.short(other, y.value) > limit * other.shape.unit);
    const touches = () => {
      const other = meets();
      return other ? { side: out(here(), other.at), short: this.short(other, y.value) } : ground.hit(outline, here());
    };
    const floor = ground.floor(outline, here());
    if (y.value < floor && before.y > floor - 1e-4) y.stopAt(floor);
    // A lot of overlap on the way down means that it came down on something.
    if (y.value < before.y && meets(2 * GAP)) y.stopAt(before.y);
    for (let round = 0, hit = touches(); hit; round++, hit = touches()) {
      if (round === 12) {
        // No way out to the side, so it stays there and climbs out.
        this.wedged = true;
        x.stopAt(before.x);
        z.stopAt(before.z);
        if (y.value < before.y) y.stopAt(before.y);
        return;
      }
      const { side, short } = hit, into = Math.min(0, x.speed * side.x + z.speed * side.z);
      x.value += side.x * short;
      z.value += side.z * short;
      x.speed -= side.x * into;
      z.speed -= side.z * into;
    }
    this.wedged = false;
  }

  private place(tilt = this.tilt.value, leaning = Math.hypot(this.leanX.value, this.leanZ.value)) {
    const { vessel, outline } = this, { parent } = vessel;
    const lean = new Quaternion().setFromAxisAngle(new Vector3(this.leanZ.value, 0, -this.leanX.value).normalize(), leaning);
    // It leans about its middle, where the hand is.
    const middle = new Vector3(0, (outline.top + outline.bottom) / 2, 0), at = new Vector3(this.x.value, this.y.value, this.z.value);
    at.add(middle).sub(middle.clone().applyQuaternion(lean));
    vessel.quaternion.setFromEuler(new Euler(0, this.yaw.value, tilt, "YZX")).premultiply(lean);
    if (parent) {
      vessel.quaternion.premultiply(parent.getWorldQuaternion(new Quaternion()).invert());
      parent.worldToLocal(at);
    }
    vessel.position.copy(at);
  }
}
