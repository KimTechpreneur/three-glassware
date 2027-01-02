import { MathUtils, Vector3 } from "three";
import { Beaker, Burette, ConicalFlask, Pour } from "three-glassware";
import { Act, LENS } from "../act.ts";
import { Bench } from "../bench.ts";
import { inTurn } from "../in-turn.ts";
import { LineUp } from "../line-up.ts";
import { BENCH, PER_ML, trace, ZERO, type Row, type Stop } from "../path.ts";
import { pourAngle } from "../pouring.ts";
import { Spring } from "../spring.ts";
import { Wall } from "../wall.ts";

/** The first fill starts at this reading and rises this fast, both in mL. It is this many seconds old in the first frame. */
const LOW = 15;
const RISE = 7.5;
const AHEAD = 0.4;
/** What the beaker keeps, in mL, and how far it tips back after the pour, in radians. So its water line comes to rest between two numbers. */
const KEPT = 85;
const BACK = 0.18;
/** Past this reading the camera rises over the flask and the tap can be seen to run. */
const ENDING = 44;
/** Where the lip of the beaker stays. */
const LIP = new Vector3(0.0045, ZERO + 0.072, 0);
/** The lamp stands to the left and a little high, so shadows on the wall fall this far to the right and down, in metres. */
const CAST = { x: 0.034, y: -0.022 };

/** The burette behind the page. Scrolling lets its liquid out, and the last screen shows all of it in the flask. */
export class Rail extends Act {
  override readonly follows = true;
  override get floods() { return this.wall.uniforms.poolGlow.value > 0; }
  /** What the burette shows now, in mL, and where its surface is on the screen, in pixels. */
  reading = 0;
  surface = { x: 0, y: 0 };
  private readonly burette: Burette;
  private readonly flask: ConicalFlask;
  private readonly bench: Bench;
  private readonly beaker: Beaker;
  private readonly fill: Pour;
  private readonly tap: Pour;
  private readonly wall = new Wall();
  private readonly scroll = new Spring(scrollY, 22);
  private readonly tilt = new Spring(0, 5);
  /** Where the lamp is moved to, from -1 to 1 each way. */
  private readonly lamp = { x: new Spring(0, 2.5), y: new Spring(0, 2.5) };
  private find: ReturnType<typeof trace>;
  private place;
  /** The rest of the kit. It is made after the first fill or the first scroll. */
  private readonly crowd = new LineUp();
  private asked = false;
  /** How much of the first fill is still to come, in mL. */
  private missing = scrollY < 10 ? LOW : 0;

  static async make(stops: Stop[], row: Row) {
    // The first one also draws the sheet of letters, so the burette, which has the most marks, comes last.
    const [flask, beaker, burette] = await inTurn(() => new ConicalFlask(), () => new Beaker(150), () => new Burette());
    return new Rail(stops, row, flask, beaker, burette, ...await inTurn(() => new Bench(0.42, flask), () => new Pour(beaker, burette), () => new Pour(burette, flask)));
  }

  private constructor(stops: Stop[], row: Row, flask: ConicalFlask, beaker: Beaker, burette: Burette, bench: Bench, fill: Pour, tap: Pour) {
    super();
    this.flask = flask;
    this.beaker = beaker;
    this.burette = burette;
    this.bench = bench;
    this.fill = fill;
    this.tap = tap;
    this.find = trace(stops);
    this.crowd.arrange(row);
    this.place = this.find(this.scroll.value);
    this.flask.position.y = BENCH;
    this.bench.position.y = BENCH;
    this.balance();
    this.scene.add(this.wall, this.bench, this.flask, this.burette, this.beaker, this.fill, this.tap);
    // The still picture has the stream in the air, and the live glass takes over from it.
    if (this.missing) this.pour(AHEAD);
  }

  /** Whether the other items stand beside the burette. */
  get crowded() { return this.crowd.ready; }
  /** How far the visitor has pushed the row to the left, in pixels. */
  private pushed = 0;
  set slide(pixels: number) {
    this.pushed = pixels;
    this.wake();
  }

  /** Takes new stops, for example after the window changed its size. */
  follow(stops: Stop[], row: Row) {
    this.find = trace(stops);
    this.crowd.arrange(row);
    this.wake();
  }

  set colour(colour: string) {
    for (const vessel of [this.burette, this.flask, this.beaker]) vessel.color.set(colour);
    this.crowd.colour = colour;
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
    this.fill.reset();
    this.balance();
  }

  /** Puts in the beaker what it still needs, and holds it a little below the tilt at which it pours. */
  private balance() {
    this.beaker.volume = KEPT + this.missing;
    this.tilt.jump(pourAngle(this.beaker) - BACK);
  }

  protected play(seconds: number) {
    this.scroll.goal = scrollY;
    // The row belongs to its section and has to move with it.
    if (this.calm || this.crowd.near(scrollY)) this.scroll.jump(scrollY);
    const scrolling = this.scroll.step(seconds), before = this.place.reading;
    this.place = this.find(this.scroll.value);
    if (!this.asked && (scrollY > 40 || !this.missing)) {
      this.asked = true;
      void this.crowd.fill(this.scene, () => `#${this.burette.color.getHexString()}`, this.prepare!).then(() => this.wake());
    }
    const lighting = this.crowd.show(this.scroll.value, seconds, this.calm);
    const pouring = this.pour(seconds), dripping = this.drain((this.place.reading - before) / seconds, seconds);
    // The page keeps the books, so the last number is exact.
    this.reading = this.place.reading + this.missing;
    this.burette.reading = this.reading;
    this.flask.volume = this.reading;
    // On its way from the row to the end it would pass behind the words of small screens.
    this.flask.visible = this.bench.visible = this.crowd.apart || this.crowd.near(this.scroll.value) || this.reading > ENDING;
    const aiming = [this.lamp.x.step(seconds), this.lamp.y.step(seconds)].includes(true);
    return lighting || scrolling || pouring || dripping || aiming;
  }

  override frame(width: number, height: number) {
    const { camera, place: { reading, scale, middle, x: stand } } = this, x = this.crowd.near(this.scroll.value) ? stand - this.pushed : stand, away = height / scale / 2 / Math.tan(LENS / 2);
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
    uniforms.poolGlow.value = beaker.visible ? 1 : this.crowd.glow.value;
    uniforms.reach.value = beaker.visible ? 1 : this.crowd.reach;
    if (!beaker.visible) uniforms.pool.value.set(0.05, BENCH + 0.13);
    uniforms.tube.value.set(across * 0.5, 0.0077, ZERO + 0.045 + down, level + down * 0.4);
    uniforms.spot.value.set(0.012, level - 0.01);
    uniforms.spotGlow.value = 0.35;
    // It stays clear of the words, which stand closer on small screens.
    uniforms.spotRoom.value = Math.min(100, this.place.x * 0.95) / this.place.scale;
    // The light ends under the top bar once the page moves.
    uniforms.ceiling.value = height + 60 - Math.min(1, this.scroll.value / 64) * 124;
  }

  /** The first fill, and after it the beaker at rest. */
  private pour(seconds: number) {
    // The beaker leaves with the words. The tube moves slower, and following it would cross the next heading.
    const risen = this.place.middle - this.find(0).middle + this.scroll.value / this.place.scale;
    // From a beaker that leaves, the stream would miss the tube. So it stops, and the tube is soon full.
    const filling = this.missing > 0, leaving = risen > 0.003 && (filling || this.beaker.outflow > 0);
    if (filling || leaving) {
      this.missing = Math.max(0, this.missing - seconds * (leaving ? 8 : 1) * RISE);
      const still = pourAngle(this.beaker);
      this.tilt.jump(leaving ? still : pourAngle(this.beaker, RISE));
      if (!this.missing) this.tilt.goal = still - BACK;
    }
    this.wall.uniforms.time.value += seconds;
    const turning = this.tilt.step(seconds);
    this.beaker.tip(this.tilt.value, LIP);
    this.beaker.position.y += risen;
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
}
