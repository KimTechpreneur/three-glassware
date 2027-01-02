import { MathUtils, Vector3, type Quaternion } from "three";
import { Beaker, ConicalFlask, Hands, type Pour, type Vessel } from "three-glassware";
import { Act } from "../act.ts";
import { Bench } from "../bench.ts";
import { inTurn } from "../in-turn.ts";
import { pourAngle } from "../pouring.ts";
import { Spring } from "../spring.ts";
import { Wall } from "../wall.ts";

/** Volumes in mL, and the flow that a careful hand aims for, in mL a second. */
const FULL = 150;
const ENOUGH = 120;
const STEADY = 13;
/** Where the beaker stands on the bench, and where its lip goes to pour: just above the mouth of the flask. */
const BESIDE = new Vector3(0.096, 0, 0);
const LIP = new Vector3(0.012, 0.16, 0);
const UP = new Vector3(0, 1, 0);
/** The outline of the beaker from the front, in metres. */
const CORNERS = [-0.035, 0.035].flatMap((x) => [0, 0.095].map((y) => new Vector3(x, y, 0)));
/** Middle of the picture, and how far from it a beaker can still be seen, in metres. */
const MIDDLE = 0.04;
const SEEN = 0.1;
/** Tilts in radians: the start of a pour, a pour in full flow and the most a slider allows. */
const READY = 0.32;
const POURING = 0.8;
/** What comes next, for a mouse or a finger and for the keyboard. */
const HINTS = {
  free: ["Pick up the beaker", "Enter picks it up"],
  held: ["Bring it over the other glass", "Left and right move it, Escape puts it down"],
  over: ["Drag up to pour, down to stop", "Arrow up pours, arrow down stops"],
};
/** Seconds after the last touch or drop until all is at rest. */
const LINGER = 1.5;

/** A beaker that shows a pour once, and then stands there for the slider or for a hand. */
export class Pouring extends Act {
  readonly beaker: Beaker;
  readonly flask: ConicalFlask;
  private readonly hands: Hands;
  /** What screen readers read out. */
  private readonly speech: HTMLElement;
  private readonly wall = new Wall();
  private readonly angle = new Spring(READY, 6);
  /** Holds what the beaker holds, to try the tilt on. */
  private readonly trial: Beaker;
  private start = 0;
  private by: "itself" | "slider" | "hand" = "itself";
  /** The way of both from where they stood to the pour, from 0 to 1. */
  private readonly way = new Spring(0, 7);
  private stood: { vessel: Vessel; position: Vector3; turn: Quaternion }[] = [];
  private hand: keyof typeof HINTS = "free";
  private quiet = 0;
  private readonly pours = new Set<Pour>();

  /** `canvas` lies over the view and takes the mouse and the fingers. */
  static async make(canvas: HTMLCanvasElement) {
    const [beaker, flask, trial] = await inTurn(() => new Beaker(), () => new ConicalFlask(), () => new Beaker());
    const [bench] = await inTurn(() => new Bench(0.42, flask, beaker));
    const [act] = await inTurn(() => new Pouring(canvas, beaker, flask, trial, bench));
    await inTurn(() => act.reach(beaker), () => act.reach(flask));
    return act;
  }

  private constructor(canvas: HTMLCanvasElement, beaker: Beaker, flask: ConicalFlask, trial: Beaker, bench: Bench) {
    super();
    const { wall } = this, view = canvas.parentElement!;
    this.beaker = beaker;
    this.flask = flask;
    this.trial = trial;
    beaker.name = "Beaker";
    flask.name = "Flask";
    for (const touch of ["pointerdown", "pointermove", "focusin", "focusout"]) view.addEventListener(touch, () => this.stir(), true);
    // The buttons over the glass, which the keyboard and screen readers press.
    view.addEventListener("click", ({ target }) => { if (target !== canvas) this.putBack(); }, true);
    view.addEventListener("keydown", (event) => {
      if (event.key.startsWith("Arrow")) this.putBack();
      if (this.hand !== "over" || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      // A step from here would take the beaker past the flask and out of the picture.
      event.preventDefault();
      event.stopPropagation();
    }, true);
    this.hands = new Hands(this.camera, canvas, []);
    this.hands.update(0);
    this.speech = view.querySelector("[aria-live]")!;
    this.hands.addEventListener("grab", () => {
      this.by = "hand";
      this.hand = "held";
    });
    this.hands.addEventListener("aim", () => { this.hand = "over"; });
    this.hands.addEventListener("release", () => { this.hand = "free"; });
    this.hands.addEventListener("pourstart", ({ pour }) => this.pours.add(pour));
    this.scene.add(wall, bench, flask, beaker, this.hands);
    wall.uniforms.edge.value = 0.9;
    this.cut({ x: MIDDLE, y: 0.128, width: 0.2, height: 0.285 });
    beaker.position.copy(BESIDE);
    this.lift();
    this.fill();
  }

  /** Puts a vessel in reach of the hands, which measure all its glass at first sight. */
  private reach(vessel: Vessel) {
    this.hands.vessels.push(vessel);
    this.hands.update(0);
  }

  /** The tilt of the beaker in radians. Setting it takes the beaker out of any hand. */
  get tilt() { return UP.clone().applyQuaternion(this.beaker.quaternion).angleTo(UP); }
  set tilt(radians: number) {
    if (this.by === "hand") this.lift();
    this.by = "slider";
    this.way.goal = 1;
    this.angle.goal = radians;
    this.wake();
  }

  set colour(colour: string) {
    this.beaker.color.set(colour);
    this.flask.color.set(colour);
    this.wake();
  }

  /** The tilt at which the beaker starts to pour what is in it now, in radians. It is found again for each whole mL, as that takes a while. */
  get early() {
    const volume = Math.round(this.beaker.volume);
    if (volume !== this.trial.volume) {
      this.trial.volume = volume;
      this.start = pourAngle(this.trial);
    }
    return this.start;
  }

  /** What is in both and in the air between them, in mL. */
  get together() { return [...this.pours].reduce((sum, { inFlight }) => sum + inFlight, this.beaker.volume + this.flask.volume); }

  /** What was lost since the beaker was filled, in mL. */
  get missed() { return [...this.pours].reduce((sum, { spilled }) => sum + spilled, 0); }

  get hint() { return HINTS[this.hand][this.hands.focused ? 1 : 0]; }

  /** The place for words over the beaker, in pixels from the corner of the view, and the width of the view. */
  above = { x: 0, y: 0, room: 0 };
  override frame(width: number, height: number) {
    super.frame(width, height);
    const corners = CORNERS.map((corner) => this.beaker.localToWorld(corner.clone()).project(this.camera));
    const middle = (Math.min(...corners.map(({ x }) => x)) + Math.max(...corners.map(({ x }) => x))) / 2, top = Math.max(...corners.map(({ y }) => y));
    this.above = { x: (0.5 + middle / 2) * width, y: Math.max(28, (0.5 - top / 2) * height - 14), room: width };
  }

  /** Starts again with a full beaker and an empty flask. They stay where a hand has put them. */
  fill() {
    this.hands.reset();
    this.speech.textContent = "";
    this.beaker.volume = FULL;
    this.flask.volume = 0;
    if (this.by !== "hand") {
      this.by = "itself";
      this.angle.jump(READY);
      // Turned back at once, or the full beaker pours for one more frame.
      this.guide(0);
    }
    this.stir();
  }

  protected play(seconds: number) {
    if (this.by === "itself" && !this.calm) this.show(seconds);
    this.hands.update(seconds);
    // It pours by itself or for the slider, so nobody has to hear of it.
    if (this.by !== "hand") this.speech.textContent = "";
    // After the hands, which may still be putting down what the slider asks for.
    const turning = this.by !== "hand" && this.guide(seconds);
    this.wall.uniforms.time.value += seconds;
    this.wall.shade(this.beaker, 0.03, -0.018);
    const busy = turning || this.hand !== "free" || this.beaker.outflow > 0 || this.flask.outflow > 0;
    this.quiet = busy ? 0 : this.quiet + seconds;
    const { x, y } = this.beaker.position, astray = this.quiet >= LINGER && this.by === "hand" && (y > 0.01 || Math.abs(x - MIDDLE) > SEEN);
    // Left hanging in the air or out of sight, it goes back over the flask.
    if (astray) this.tilt = READY;
    return astray || this.quiet < LINGER;
  }

  /** Plays on for a while. */
  private stir() {
    this.quiet = 0;
    this.wake();
  }

  /** In its own pour the beaker hangs high in the air. Before a key takes one of them, both stand on the bench again. */
  private putBack() {
    if (this.by !== "hand") for (const { vessel, position, turn } of this.stood) {
      vessel.position.copy(position);
      vessel.quaternion.copy(turn);
    }
  }

  /** Starts the way up to the pour from where both stand now. */
  private lift() {
    this.stood = [this.beaker, this.flask].map((vessel) => ({ vessel, position: vessel.position.clone(), turn: vessel.quaternion.clone() }));
    this.way.jump(this.calm ? 1 : 0);
    this.angle.jump(0);
  }

  private show(seconds: number) {
    const { way, angle } = this;
    if (this.flask.volume < ENOUGH) {
      way.goal = 1;
      // Tip further only while the stream is thin.
      if (way.value === 1 && this.beaker.outflow < STEADY) angle.goal += seconds * 0.35;
      return;
    }
    angle.goal = 0;
    if (angle.value < 0.01) way.goal = 0;
    if (way.value > 0) return;
    this.by = "hand";
    this.fill();
  }

  /** Puts the flask in the middle and tips the beaker over it. Says whether they still move. */
  private guide(seconds: number) {
    const { beaker, flask, way, angle, stood } = this, coming = way.step(seconds), turning = way.goal === 1 && !coming && angle.step(seconds);
    flask.position.setScalar(0);
    for (const vessel of [flask, beaker]) vessel.rotation.set(0, 0, 0);
    beaker.tip(angle.value, LIP);
    // Up comes before across, so the beaker never goes through the flask.
    if (way.value < 1) for (const { vessel, position, turn } of stood) {
      const { x, y, z } = vessel.position, up = MathUtils.clamp(way.value * 2, 0, 1), across = MathUtils.clamp(way.value * 2 - 1, 0, 1);
      vessel.position.set(MathUtils.lerp(position.x, x, across), MathUtils.lerp(position.y, y, up), MathUtils.lerp(position.z, z, across));
      vessel.quaternion.slerpQuaternions(turn, vessel.quaternion.clone(), up);
    }
    return coming || turning;
  }

  /** A pour caught halfway. */
  protected override rest() {
    this.beaker.volume = 110;
    this.flask.volume = 40;
    this.way.jump(1);
    this.angle.jump(POURING);
    this.play(0);
  }
}
