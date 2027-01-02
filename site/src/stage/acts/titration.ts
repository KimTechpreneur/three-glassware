import { Burette, ConicalFlask, Pour, Solution } from "three-glassware";
import { flaskAfter, STRENGTH } from "@/content/titration.ts";
import { Act } from "../act.ts";
import { Bench } from "../bench.ts";
import { inTurn } from "../in-turn.ts";
import { Spring } from "../spring.ts";
import { Wall } from "../wall.ts";

/** Speed of the liquid, in mL a second, at which the tap is fully open. */
const OPEN = 3;

/** Base runs into acid. The page says how much has gone in, forwards and backwards, and the chemistry of the kit gives the colour. */
export class Titration extends Act {
  private readonly burette: Burette;
  private readonly flask: ConicalFlask;
  private readonly pour: Pour;
  private readonly wall = new Wall();
  private readonly added = new Spring(0, 12);
  private mixed = -1;

  static async make() {
    const [burette, flask] = await inTurn(() => new Burette(), () => new ConicalFlask(100));
    return new Titration(burette, flask, ...await inTurn(() => new Pour(burette, flask), () => new Bench(0.42, flask)));
  }

  private constructor(burette: Burette, flask: ConicalFlask, pour: Pour, bench: Bench) {
    super();
    this.burette = burette;
    this.flask = flask;
    this.pour = pour;
    this.burette.contents = new Solution({ NaOH: STRENGTH }, this.burette.capacity);
    this.burette.position.y = 0.122;
    this.wall.uniforms.edge.value = 0.9;
    this.wall.uniforms.pool.value.set(0, 0.08);
    this.wall.uniforms.reach.value = 1.2;
    this.scene.add(this.wall, bench, this.flask, this.burette, this.pour);
    this.cut({ y: 0.104, height: 0.24, width: 0.1 });
    this.mix();
  }

  /** How much base has gone in, in mL. */
  set base(ml: number) {
    this.added.goal = ml;
    this.wake();
  }

  protected override rest() {
    this.added.jump(this.added.goal);
    this.mix();
  }

  protected play(seconds: number) {
    const before = this.added.value, moving = this.added.step(seconds), speed = (this.added.value - before) / Math.max(seconds, 0.001);
    if (this.calm) this.added.jump(this.added.goal);
    this.burette.open = Math.min(1, Math.max(0, speed / OPEN));
    this.pour.update(seconds);
    this.mix();
    return moving || this.pour.inFlight > 0;
  }

  /** The page keeps the books: what the drops carry is for show. */
  private mix() {
    const ml = this.added.value;
    this.burette.reading = ml;
    if (Math.abs(ml - this.mixed) < 0.002) return;
    this.mixed = ml;
    this.flask.contents = flaskAfter(ml, Solution);
  }
}
