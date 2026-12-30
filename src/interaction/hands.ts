import { Color, Group, MathUtils, Raycaster, Vector2, Vector3, type Camera, type Object3D, type Object3DEventMap } from "three";
import type { Pour } from "../pour.ts";
import { TipVessel } from "../tip-vessel.ts";
import type { Vessel } from "../vessel.ts";
import { Carry, type Room } from "./carry.ts";
import { follow } from "./follow.ts";
import { Labels } from "./labels.ts";
import { Glow, Marks, shown } from "./marks.ts";
import { Outline } from "./outline.ts";
import { Pours } from "./pours.ts";
import { fixed, hangs, setTurn, squeezed, turnOf } from "./tap.ts";

const UP = new Vector3(0, 1, 0);
/** Longest step that vessels are moved on by at once, in seconds. */
const STEP = 1 / 60;
/** How far beside a vessel a finger may land, in pixels. */
const FINGER = 22;
/** Length of the drag that goes from upright to a full pour, or from a closed tap to an open one, in pixels. */
const DRAG = 150;
/** A hand rests when it moves slower than this, in pixels per second, over about this many seconds. */
const RESTING = 60;
const TRAIL = 0.05;
/** A filler lets out drops as soon as it is pressed. */
const PRESSED = 0.15;
/** How far one key opens a closed tap, for about a drop every second. */
const DROPS = 0.18;
/** One press of an arrow key: the share of a full drag, and the way over the bench in metres. */
const NOTCH = 0.05;
const PACE = 0.015;

export interface HandsEvents extends Object3DEventMap {
  /** A vessel is picked up, or a tap or filler is taken hold of. */
  grab: { vessel: Vessel };
  /** The lip of a carried vessel is over `below`, so it can pour. */
  aim: { vessel: Vessel; below: Vessel };
  /** Liquid leaves `pour.from`. `to` is missing when nothing is below, so it runs on to the bench. */
  pourstart: { pour: Pour; to?: Vessel };
  /** `volume` is what left since the start and `spilled` is how much of that was lost, in cm³. */
  pourend: { pour: Pour; to?: Vessel; volume: number; spilled: number };
  release: { vessel: Vessel };
}

export interface HandsOptions {
  /** Adds the layer for the keyboard and for screen readers. It is on unless you turn it off. */
  labels?: boolean;
}

/** A pointer that holds something. */
interface Grip {
  vessel: Vessel;
  x: number;
  y: number;
  /** Where the pointer has been of late, and whether it has rested since the lip arrived. */
  trail: Vector2;
  rested: boolean;
  /** Where the drag that tips or turns it starts, in pixels from the top. */
  start: number;
  /** How far open a tap was then. */
  turn: number;
  /** The point that was taken hold of, and the way from there to the origin of the vessel. */
  at: Vector3;
  origin: Vector3;
}

/**
 * Lets people pick up, carry and pour with a mouse, a finger or the keyboard, and turn taps.
 * Add it to the scene and call `update` every frame. It pours by itself, so these vessels need no `Pour` of their own.
 * Vessels stand on the gear in the same scene and stay clear of it.
 */
export class Hands extends Group<HandsEvents> {
  readonly camera: Camera;
  readonly canvas: HTMLCanvasElement;
  /** The vessels that can be handled. Add or remove some at any time. */
  readonly vessels: Vessel[];
  /** World height of the bench that vessels stand on. */
  bench = 0;
  /** Colour of the highlight and the marks. Change it in place. */
  readonly accent = new Color("#2f7bff");
  /** Says more about a vessel to screen readers, such as the colour of what is in it. A change is read out at once. */
  describe?: (vessel: Vessel) => string;
  /** The vessel that the keyboard is on. */
  focused?: Vessel;

  private readonly labels?: Labels;
  private readonly listening = new AbortController();
  private readonly motion = matchMedia("(prefers-reduced-motion: reduce)");
  private readonly caster = new Raycaster();
  private readonly grips = new Map<number, Grip>();
  private readonly carries = new Map<Vessel, { carry: Carry; marks: Marks }>();
  private readonly glows = new Map<Vessel, Glow>();
  private readonly pours = new Pours(this);
  /** Vessels whose stopper is out for as long as they pour or are poured into. */
  private readonly uncorked = new Set<Vessel>();
  /** Where a mouse went since the last frame. Looking for glass under it takes too long to do without need. */
  private pointer?: Vector2;
  private hovered?: Vessel;
  private cursor = "";
  private readonly ownCursor: string;

  constructor(camera: Camera, canvas: HTMLCanvasElement, vessels: Vessel[], { labels = true }: HandsOptions = {}) {
    super();
    this.camera = camera;
    this.canvas = canvas;
    this.vessels = vessels;
    this.ownCursor = canvas.style.cursor;
    if (labels) this.labels = new Labels(this);
    // Captured, so that camera controls on the same canvas never see a touch that is meant for a vessel.
    const options = { capture: true, signal: this.listening.signal };
    canvas.addEventListener("pointerdown", (event) => this.down(event), options);
    canvas.addEventListener("pointermove", (event) => this.move(event), options);
    canvas.addEventListener("pointerleave", () => { this.hovered = this.pointer = undefined; }, options);
    for (const end of ["pointerup", "pointercancel", "lostpointercapture"] as const) canvas.addEventListener(end, (event) => this.letGo(event.pointerId), options);
    // The page may scroll from anywhere on the canvas but a vessel. Pointer events alone cannot decide that per touch.
    canvas.addEventListener("touchstart", (event) => { if (this.grips.size) event.preventDefault(); }, { ...options, passive: false });
  }

  // Marks and streams are placed in world space, so the parents must not move them.
  override updateMatrixWorld() {
    this.matrixWorld.identity();
    for (const child of this.children) child.updateMatrixWorld(true);
  }

  /** Moves everything on by `seconds`. */
  update(seconds: number) {
    const room = this.room();
    for (const [id, { vessel }] of this.grips) if (!room.vessels.includes(vessel)) this.letGo(id);
    for (const grip of this.grips.values()) this.steer(grip, room, seconds);
    for (const [vessel, { carry, marks }] of this.carries) {
      if (this.byKeys(vessel)) carry.aim = this.below(carry, room, true);
      if (carry.aim) for (const part of [vessel, carry.aim]) this.uncork(part);
      const { ready } = carry;
      for (let left = Math.min(seconds, 0.1); left > 1e-6; left -= STEP) carry.update(Math.min(left, STEP), room);
      if (carry.ready && !ready) this.dispatchEvent({ type: "aim", vessel, below: carry.over! });
      if (carry.landed) carry.settle();
      marks.update(carry, seconds);
      if (carry.landed || !room.vessels.includes(vessel)) this.forget(vessel);
    }
    this.pours.update(seconds, room, (vessel) => this.carries.get(vessel)?.carry.over);
    this.cork();
    this.shine(seconds, room);
    this.labels?.update(seconds, room);
  }

  /** Picks up a vessel without a pointer, as the keyboard does. */
  take(vessel: Vessel) {
    if (vessel instanceof TipVessel || this.carries.get(vessel)?.carry.held) return;
    this.hold(vessel).take(this.bench);
    this.dispatchEvent({ type: "grab", vessel });
  }

  /** Lets go of a vessel, which then stands on the bench or on gear. A filler springs back, and a tap stays as it is. */
  release(vessel: Vessel) {
    this.carries.get(vessel)?.carry.letGo();
    if (squeezed(vessel)) vessel.open = 0;
    this.dispatchEvent({ type: "release", vessel });
  }

  /**
   * One step without a pointer: `right` and `up` are 1, 0 or -1.
   * It moves a vessel over the bench, tips one that is over another, and turns a tap.
   */
  nudge(vessel: Vessel, right: number, up: number) {
    if (vessel instanceof TipVessel) {
      setTurn(vessel, turnOf(vessel) + up * NOTCH);
      return;
    }
    this.take(vessel);
    const { carry } = this.carries.get(vessel)!, { over, ready, want, outline } = carry, across = this.room().right;
    if (right && over && !ready) return;
    if (over && right) {
      const { x, z } = over.getWorldPosition(new Vector3());
      want.set(x, want.y, z);
      carry.shift(across.multiplyScalar(right * 1.5 * (outline.width + new Outline(over).width)));
    } else if (over) carry.pull = MathUtils.clamp(carry.pull + up * NOTCH, 0, 1);
    else carry.shift(across.clone().multiplyScalar(right).addScaledVector(UP.clone().cross(across), up).multiplyScalar(PACE * outline.unit));
  }

  /** What Enter does: picks a vessel up or puts it down, closes a tap or opens it to single drops. */
  toggle(vessel: Vessel) {
    if (vessel instanceof TipVessel) setTurn(vessel, vessel.open ? 0 : DROPS);
    else if (this.byKeys(vessel)) this.release(vessel);
    else this.take(vessel);
  }

  /** Whether it is held without a pointer. */
  byKeys(vessel: Vessel) {
    return !!this.carries.get(vessel)?.carry.held && ![...this.grips.values()].some((grip) => grip.vessel === vessel);
  }

  /** Lets go of everything where it is, and takes away what is in the air. For a scene that starts over, before you put the vessels back. */
  reset() {
    for (const id of this.grips.keys()) this.letGo(id);
    for (const [vessel, { carry }] of this.carries) {
      if (carry.held) this.release(vessel);
      this.forget(vessel);
    }
    this.pours.reset();
    this.cork();
  }

  override dispose() {
    this.reset();
    this.dispatchEvent({ type: "dispose" });
    this.listening.abort();
    this.labels?.dispose();
    for (const glow of this.glows.values()) glow.dispose();
    this.pours.dispose();
    this.clear();
    this.canvas.style.cursor = this.ownCursor;
  }

  private down(event: PointerEvent) {
    const { pointerId, clientX: x, clientY: y } = event;
    if (event.button !== 0 || this.grips.has(pointerId)) return;
    const hit = this.pick(x, y, event.pointerType === "mouse" ? 0 : FINGER);
    if (!hit) return;
    event.stopImmediatePropagation();
    const { vessel, at } = hit;
    // A second finger on the same vessel does nothing.
    if ([...this.grips.values()].some((grip) => grip.vessel === vessel)) return;
    this.canvas.setPointerCapture(pointerId);
    this.hovered = event.pointerType === "mouse" ? vessel : undefined;
    const origin = vessel.getWorldPosition(new Vector3()).sub(at);
    const turn = vessel instanceof TipVessel ? Math.max(turnOf(vessel), squeezed(vessel) ? PRESSED : 0) : 0;
    this.grips.set(pointerId, { vessel, x, y, trail: new Vector2(x, y), rested: false, start: y, turn, at, origin });
    if (!(vessel instanceof TipVessel)) this.hold(vessel).take(this.bench);
    this.dispatchEvent({ type: "grab", vessel });
  }

  private move(event: PointerEvent) {
    const { pointerId, clientX, clientY, buttons, pointerType } = event, grip = this.grips.get(pointerId);
    if (!grip) {
      this.hovered = this.pointer = undefined;
      if (!buttons && pointerType !== "touch") this.pointer = new Vector2(clientX, clientY);
      return;
    }
    event.stopImmediatePropagation();
    // The button came up where this page could not see it.
    if (!buttons) this.letGo(pointerId);
    else Object.assign(grip, { x: clientX, y: clientY });
  }

  private letGo(pointerId: number) {
    const grip = this.grips.get(pointerId);
    if (!grip) return;
    this.grips.delete(pointerId);
    this.release(grip.vessel);
  }

  /** Does what the pointer asks for. */
  private steer(grip: Grip, room: Room, seconds: number) {
    const { vessel, x, y, turn, at, origin } = grip;
    if (vessel instanceof TipVessel) {
      // A filler is pressed down, and the key of a tap goes up as it opens.
      const drag = (grip.start - y) / DRAG;
      setTurn(vessel, turn + (squeezed(vessel) ? -drag : drag));
      return;
    }
    const { carry } = this.carries.get(vessel)!;
    carry.follow(follow(this.rayAt(x, y), at, this.camera.getWorldDirection(new Vector3()), room.right).add(origin), room.bench);
    carry.aim = this.below(carry, room, false);
    // The end of the move that brought it here must not pour yet, so the hand has to slow down before it counts.
    const lag = grip.trail.lerp(new Vector2(x, y), 1 - Math.exp(-seconds / TRAIL)).distanceTo(new Vector2(x, y));
    grip.rested = carry.ready && (grip.rested || lag < RESTING * TRAIL);
    // Moving down past the start takes it along, so that up always tips at once, even near the top of the screen.
    grip.start = grip.rested ? Math.max(grip.start, y) : y;
    carry.pull = MathUtils.clamp((grip.start - y) / DRAG, 0, 1);
  }

  private uncork(vessel: Vessel) {
    if (!vessel.closed) return;
    vessel.closed = false;
    this.uncorked.add(vessel);
  }

  /** Puts stoppers back once the pouring is over. */
  private cork() {
    const busy = [...this.carries.values()].flatMap(({ carry: { vessel, aim, over } }) => (aim || over ? [vessel, aim, over] : []));
    for (const vessel of this.uncorked) {
      if (busy.includes(vessel) || this.pours.reach(vessel)) continue;
      vessel.closed = true;
      this.uncorked.delete(vessel);
    }
  }

  private hold(vessel: Vessel) {
    const held = this.carries.get(vessel);
    if (held) return held.carry;
    const carry = new Carry(vessel, this.room()), marks = new Marks(this.accent);
    this.carries.set(vessel, { carry, marks });
    this.add(marks);
    return carry;
  }

  private forget(vessel: Vessel) {
    const { marks } = this.carries.get(vessel)!;
    this.remove(marks);
    marks.dispose();
    this.carries.delete(vessel);
  }

  private room(): Room {
    this.camera.updateMatrixWorld();
    const right = new Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0).setY(0).normalize();
    return { bench: this.bench, vessels: this.vessels.filter(shown), right, calm: this.motion.matches };
  }

  private rayAt(x: number, y: number) {
    const { left, top, width, height } = this.canvas.getBoundingClientRect();
    const across = MathUtils.clamp((x - left) / width, 0, 1), down = MathUtils.clamp((y - top) / height, 0, 1);
    this.caster.setFromCamera(new Vector2(across * 2 - 1, 1 - down * 2), this.camera);
    return this.caster.ray;
  }

  /** The vessel at a point of the page, or the nearest one within `slack` pixels. */
  private pick(x: number, y: number, slack: number) {
    const vessels = this.room().vessels.filter((vessel) => !fixed(vessel));
    for (const vessel of vessels) vessel.updateWorldMatrix(true, true);
    for (const far of slack ? [0, slack / 2, slack] : [0]) {
      const hits = Array.from({ length: far ? 8 : 1 }, (_, i) => {
        this.rayAt(x + far * Math.cos((i * Math.PI) / 4), y + far * Math.sin((i * Math.PI) / 4));
        return this.caster.intersectObjects(vessels)[0];
      }).filter(Boolean).sort((a, b) => a.distance - b.distance);
      if (!hits.length) continue;
      let part: Object3D | null = hits[0].object;
      while (part && !vessels.includes(part as Vessel)) part = part.parent;
      return { vessel: part as Vessel, at: this.rayAt(x, y).at(hits[0].distance, new Vector3()) };
    }
  }

  /** The vessel that a carried one is brought over, judged by what the screen shows. */
  private below(carry: Carry, { vessels, right }: Room, byKeys: boolean) {
    if (carry.boxed || carry.atHome) return;
    const { width, height } = this.canvas.getBoundingClientRect(), steep = Math.abs(this.camera.getWorldDirection(new Vector3()).y);
    const onScreen = (point: Vector3) => new Vector2(width / 2, height / 2).multiply(point.clone().project(this.camera) as unknown as Vector2);
    const { goal, outline } = carry, { unit } = outline, lifted = carry.lifted / unit, rim = onScreen(goal.clone().setY(goal.y + outline.top)), away = UP.clone().cross(right);
    let best: Vessel | undefined, least = Infinity;
    for (const vessel of vessels) {
      const other = this.carries.get(vessel)?.carry, shape = new Outline(vessel), mouth = vessel.getMouth(new Vector3());
      // One that tips itself, or that is on its way down, is no place to pour into. Neither is one with a funnel or a tip in its mouth.
      if (vessel === carry.vessel || squeezed(vessel) || other?.over || other?.held === false || vessels.some((above) => standsIn(above, vessel))) continue;
      const deep = Math.abs(goal.clone().sub(mouth).dot(away)), at = onScreen(mouth), metre = onScreen(mouth.clone().addScaledVector(right, 0.01)).distanceTo(at) * 100;
      const there = carry.aim === vessel, rise = (rim.y - at.y) / metre / unit;
      // Side by side on the bench, two vessels have to overlap. Once lifted, it is enough to come near.
      // Once there, it takes a larger move to leave, and more so while it pours, as a hand that goes up drifts sideways too.
      const ease = MathUtils.lerp(MathUtils.smoothstep(lifted, 0.01, 0.04), 0.3, steep), near = (outline.width + shape.width) * (0.85 + 0.15 * ease) + 0.03 * unit * ease;
      const reach = there ? near * (1.4 + carry.pull) : near;
      const across = Math.abs(rim.x - at.x) / metre / reach, tall = (outline.top - outline.bottom) / unit, low = hangs(vessel) ? 0 : (shape.top - shape.bottom) / unit;
      // It may be held level with the other one anywhere, but under one that hangs it is there to catch.
      const inside = byKeys ? deep < 0.1 * unit && (low > 0 || vessels.some((under) => standsIn(vessel, under)))
        : rise > -MathUtils.lerp(low + (there ? 0.07 : 0.04), reach, steep) && (there || rise < MathUtils.lerp(tall + 0.1, reach, steep));
      // Of two above each other, it goes to the one it is level with.
      const miss = across + Math.abs(rise);
      if (inside && across < 1 && miss < least) [best, least] = [vessel, miss];
    }
    return best;
  }

  /** Lights up what the pointer or the keyboard is on, and sets the cursor. */
  private shine(seconds: number, { vessels }: Room) {
    const [grip] = this.grips.values(), carried = [...this.carries.values()].map(({ carry }) => carry).filter(({ held }) => held);
    if (this.pointer) this.hovered = this.pick(this.pointer.x, this.pointer.y, 0)?.vessel;
    this.pointer = undefined;
    if (!vessels.includes(this.hovered!)) this.hovered = undefined;
    for (const [vessel, glow] of this.glows) {
      if (vessels.includes(vessel)) continue;
      this.remove(glow);
      glow.dispose();
      this.glows.delete(vessel);
    }
    for (const vessel of vessels) {
      const part = carried.find((carry) => carry.vessel === vessel || carry.over === vessel);
      // While it pours, the liquid is what matters.
      const lit = part?.pull ? 0.25 : part?.over === vessel || vessel === this.focused ? 1 : part || vessel === this.hovered || vessel === grip?.vessel ? 0.6 : 0;
      let glow = this.glows.get(vessel);
      if (!glow && lit) {
        this.glows.set(vessel, glow = new Glow(vessel, this.accent));
        this.add(glow);
      }
      glow?.update(lit, seconds);
    }
    const on = grip?.vessel ?? this.hovered, turns = on instanceof TipVessel || this.carries.get(on!)?.carry.ready;
    const cursor = on ? (turns ? "ns-resize" : grip ? "grabbing" : "grab") : this.ownCursor;
    if (cursor !== this.cursor) this.canvas.style.cursor = this.cursor = cursor;
  }
}

/** Whether the tip of a vessel is inside another one. */
const standsIn = (tip: Vessel, vessel: Vessel) => tip instanceof TipVessel && tip !== vessel && vessel.catches(tip.outlet) && tip.outlet.y < vessel.getMouth(new Vector3()).y;
