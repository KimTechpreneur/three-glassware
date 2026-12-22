import { MathUtils, Vector3 } from "three";
import { Beaker, Burette, ConicalFlask, Pour } from "three-glassware";
import { Act, LENS } from "../act.ts";
import { Bench } from "../bench.ts";
import { pourAngle } from "../pour-angle.ts";
import { Spring } from "../spring.ts";
import { Wall } from "../wall.ts";

/** Sizes of the kit's burette in metres: the height of its zero mark and the length that holds 1 mL. */
const ZERO = 0.567;
const PER_ML = 0.0092;
/** The bench lies this far below the tip of the burette. */
const BENCH = -0.16;
/** The first fill starts at this reading and rises this fast, both in mL. */
const LOW = 12;
const RISE = 7.5;
/** Past this reading the camera rises over the flask and the tap can be seen to run. */
const ENDING = 44;
/** How far the beaker is tipped while it pours, in radians, and where its lip stays. */
const POURING = 1.12;
const LIP = new Vector3(0.0045, ZERO + 0.072, 0);
/** The lamp stands to the left and a little high, so shadows on the wall fall this far to the right and down, in metres. */
const CAST = { x: 0.034, y: -0.022 };

/** What the burette shows when the page is scrolled to `top`, and how the camera sees it there. All lengths are in pixels. */
export interface Stop {
  top: number;
  /** In mL. */
  reading: number;
  /** Pixels to a metre. */
  scale: number;
  /** How far below the middle of the screen the surface stays, or the bench on the last stop. */
  below: number;
  /** Where the tube stands, from the left. */
  x: number;
  /** The tube reaches `x` between these two places of the page. Without them it takes the whole way from the stop before. */
  slide?: [from: number, to: number];
}

/** The burette behind the page. Scrolling lets its liquid out, and the last screen shows all of it in the flask. */
export class Rail extends Act {
  /** What the burette shows now, in mL, and where its surface is on the screen, in pixels. */
  reading = 0;
  surface = { x: 0, y: 0 };
  private readonly burette = new Burette();
  private readonly flask = new ConicalFlask();
  private readonly beaker = new Beaker();
  private readonly fill = new Pour(this.beaker, this.burette);
  private readonly tap = new Pour(this.burette, this.flask);
  private readonly wall = new Wall();
  private readonly scroll = new Spring(scrollY, 22);
  private readonly tilt = new Spring(POURING, 5);
  /** Where the lamp is moved to, from -1 to 1 each way. */
  private readonly lamp = { x: new Spring(0, 2.5), y: new Spring(0, 2.5) };
  private stops: (Stop & { middle: number })[] = [];
  private place = { reading: 0, scale: 1, middle: 0, x: 0 };
  /** How much of the first fill is still to come, in mL, and the tilt at which the beaker stops pouring. */
  private missing = scrollY < 10 ? LOW : 0;
  private still = POURING;

  constructor(stops: Stop[]) {
    super();
    this.follow(stops);
    this.flask.position.y = BENCH;
    const bench = new Bench(0.42, this.flask);
    bench.position.y = BENCH;
    this.beaker.volume = 150;
    this.scene.add(this.wall, bench, this.flask, this.burette, this.beaker, this.fill, this.tap);
  }

  /** Takes new stops, for example after the window changed its size. */
  follow(stops: Stop[]) {
    // `middle` is how high the camera points on the tube, in metres.
    this.stops = stops.map((stop, i) => ({ ...stop, middle: (i === stops.length - 1 ? BENCH : ZERO - stop.reading * PER_ML) + stop.below / stop.scale }));
    this.wake();
  }

  set colour(colour: string) {
    for (const vessel of [this.burette, this.flask, this.beaker]) vessel.color.set(colour);
    this.wake();
  }

  /** Tips the beaker back by a share of what it can, from 0 to 1. */
  tip(share: number) {
    this.tilt.goal = this.still - share * 0.35;
    this.wake();
  }

  /** Moves the lamp, from -1 to 1 each way, so the shadows and highlights slide. */
  aim(x: number, y: number) {
    this.lamp.x.goal = x;
    this.lamp.y.goal = y;
    this.wake();
  }

  protected override rest() {
    this.missing = 0;
    this.beaker.volume = 110;
    this.still = pourAngle(this.beaker);
    this.tilt.jump(this.still);
  }

  protected play(seconds: number) {
    this.scroll.goal = scrollY;
    if (this.calm) this.scroll.jump(scrollY);
    const scrolling = this.scroll.step(seconds), before = this.place.reading;
    this.place = this.find(this.scroll.value);
    const pouring = this.pour(seconds), dripping = this.drain((this.place.reading - before) / seconds, seconds);
    // The page keeps the books, so the last number is exact.
    this.reading = this.place.reading + this.missing;
    this.burette.reading = this.reading;
    this.flask.volume = this.reading;
    const aiming = [this.lamp.x.step(seconds), this.lamp.y.step(seconds)].includes(true);
    return scrolling || pouring || dripping || aiming;
  }

  override frame(width: number, height: number) {
    const { camera, place: { reading, scale, middle, x } } = this, away = height / scale / 2 / Math.tan(LENS / 2);
    const above = MathUtils.smoothstep(reading, ENDING, 50) * 0.15;
    camera.aspect = width / height;
    // Shifts the picture as a view camera does, so the tube is seen square on wherever it stands.
    camera.setViewOffset(width, height, width / 2 - x, 0, width, height);
    camera.position.set(0, middle + away * Math.sin(above), away * Math.cos(above));
    camera.lookAt(0, middle, 0);
    this.surface = { x, y: height / 2 - (ZERO - this.reading * PER_ML - middle) * scale };
    this.cast(height);
  }

  /** Throws the shadows and the coloured light on the wall. */
  private cast(height: number) {
    const { beaker, burette, lamp, wall } = this, { uniforms } = wall, { level } = burette;
    const across = CAST.x - lamp.x.value * 0.02, down = CAST.y + lamp.y.value * 0.014;
    this.scene.environmentRotation.y = lamp.x.value * 0.3;
    wall.shade(beaker, across, down);
    uniforms.poolGlow.value = beaker.visible ? 1 : 0;
    uniforms.tube.value.set(across * 0.5, 0.0077, ZERO + 0.045 + down, level + down * 0.4);
    uniforms.spot.value.set(0.012, level - 0.01);
    uniforms.spotGlow.value = 0.35;
    // The light ends under the top bar once the page moves.
    uniforms.ceiling.value = height + 60 - Math.min(1, this.scroll.value / 64) * 124;
  }

  /** The first fill, and after it the beaker at rest. */
  private pour(seconds: number) {
    const filling = this.missing > 0;
    if (filling) {
      this.missing = Math.max(0, this.missing - seconds * RISE);
      if (!this.missing) {
        this.still = pourAngle(this.beaker);
        this.tip(0);
      }
    }
    this.wall.uniforms.time.value += seconds;
    const turning = this.tilt.step(seconds), { scale, middle } = this.place, [first] = this.stops;
    this.beaker.tip(this.tilt.value, LIP);
    // The beaker leaves with the words. The tube moves slower, and following it would cross the next heading.
    this.beaker.position.y += middle - first.middle + this.scroll.value / scale;
    this.beaker.visible = this.fill.visible = this.scroll.value < innerHeight;
    this.fill.update(seconds);
    return filling || turning || this.beaker.outflow > 0;
  }

  /** Opens the tap as far as the page is scrolled fast, so slow hands see drops and quick ones a stream. */
  private drain(speed: number, seconds: number) {
    this.tap.visible = this.place.reading > ENDING;
    this.burette.open = MathUtils.clamp(speed / 3, 0, 1);
    if (this.tap.visible) this.tap.update(seconds);
    return this.tap.visible && speed > 0.001;
  }

  /** The place between two stops that the page is scrolled to. */
  private find(top: number) {
    const { stops } = this, passed = stops.filter((stop) => stop.top <= top).length;
    const a = stops[Math.max(0, passed - 1)], b = stops[Math.min(passed, stops.length - 1)];
    const share = MathUtils.clamp((top - a.top) / Math.max(1, b.top - a.top), 0, 1), mix = (key: "reading" | "middle") => MathUtils.lerp(a[key], b[key], share);
    const x = MathUtils.lerp(a.x, b.x, b.slide ? MathUtils.smoothstep(top, ...b.slide) : share);
    return { reading: mix("reading"), middle: mix("middle"), x, scale: a.scale * (b.scale / a.scale) ** share };
  }
}
