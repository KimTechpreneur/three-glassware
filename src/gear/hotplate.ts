import { Group, Mesh, MeshStandardMaterial, Vector3, type Object3D } from "three";
import { remembered } from "../item.ts";
import { RED, WHITE } from "../materials.ts";
import { fused } from "../shapes.ts";
import { share } from "../tip-vessel.ts";
import { area, Gear, meet } from "./gear.ts";
import { BLACK, cut, knob, plan, printed, slab, spun } from "./parts.ts";

/** Height of the plate, and width of the housing that carries it, in metres. */
const TOP = 0.105;
const WIDTH = 0.22;
const PLATE = 0.18;
/** The sloping panel in front, from its upper to its lower edge, as distance to the front and height. */
const PANEL = { from: [0.11, 0.086], to: [0.205, 0.044] } as const;
const SLOPE = Math.atan2(PANEL.from[1] - PANEL.to[1], PANEL.to[0] - PANEL.from[0]);
/** How far a knob turns to each side of upright, and how far the knobs are from the middle. */
const TURN = 0.75 * Math.PI;
const APART = 0.052;
/** Turns per second at full speed, which is 1500 a minute. */
const FASTEST = 25;
/** A stirring bar of 25 by 6 mm, with a ring 7 mm wide round its middle. It is red, since a white one is lost on the white plate. */
const BAR = { half: 0.0125, radius: 0.003, ring: 0.0035 };
const BAR_NAME = "stirring bar";

const CASE = new MeshStandardMaterial({ color: "#9ba0a7", roughness: 0.3 });
const LAMP = new MeshStandardMaterial({ color: "#5a1410", emissive: "#ff3a1c", emissiveIntensity: 0, roughness: 0.2 });

/** Lays something that was made flat on the sloping panel. */
function onPanel<Part extends Object3D>(part: Part) {
  part.rotation.x = SLOPE;
  part.position.set(0, (PANEL.from[1] + PANEL.to[1]) / 2, (PANEL.from[0] + PANEL.to[0]) / 2);
  return part;
}

/** Marks round a knob, longer at both ends and in the middle. */
const dial = (x: number, material: MeshStandardMaterial) => onPanel(fused(...Array.from({ length: 11 }, (_, i) => {
  const turn = TURN * (1 - i / 5), long = i % 5 ? 0.003 : 0.0055, mark = printed(0.0011, long, material), away = 0.0235 + long / 2;
  mark.rotation.y = turn;
  mark.position.set(x - Math.sin(turn) * away, 0.0014, -Math.cos(turn) * away);
  return mark;
})));

const design = remembered(() => {
  const side = plan([[-0.105, 0.004, 0.006], [0.225, 0.004, 0.006], [0.225, 0.036, 0.008], [...PANEL.to, 0.012], [...PANEL.from, 0.012], [-0.105, 0.086, 0.008]]);
  const box = cut(side, WIDTH, CASE, 0.003);
  // From lying flat to standing on its edge.
  box.rotation.set(Math.PI / 2, -Math.PI / 2, 0, "YXZ");
  box.position.x = WIDTH / 2;
  const skirt = cut(slab(0.168, 0.168, 0.008), 0.013, BLACK), plate = cut(slab(PLATE, PLATE, 0.01), 0.008, WHITE, 0.0016);
  skirt.position.y = 0.0855;
  plate.position.y = TOP - 0.008;
  const target = spun([[0.0512, TOP + 0.0001], [0.0503, TOP + 0.0001]], CASE), panel = onPanel(cut(slab(0.2, 0.086, 0.006), 0.0012, BLACK, 0.0004));
  const feet = [-1, 1].flatMap((x) => [-0.085, 0.2].map((z) => {
    const foot = spun([[0, 0], [0.008, 0, 0.0008], [0.009, 0.005], [0, 0.005]], BLACK);
    foot.position.set(x * 0.09, 0, z);
    return foot;
  }));
  const [heat, stir] = [-APART, APART].map((x) => {
    const turned = knob(0.0185, 0.014);
    turned.position.set(x, 0.001, 0);
    return turned;
  });
  const lamp = spun([[0, 0], [0.0032, 0], [0.003, 0.0016, 0.001], [0, 0.0026]], LAMP);
  lamp.position.y = 0.0008;
  heat.name = "heat";
  stir.name = "stir";
  lamp.name = "lamp";
  return new Group().add(fused(box, target), fused(skirt, panel, ...feet), fused(plate, dial(APART, WHITE)), dial(-APART, RED), onPanel(new Group().add(heat, stir, lamp)));
});

const stirringBar = remembered(() => {
  const { half, radius, ring } = BAR;
  const bar = spun([[0, -half], [radius, -half, 0.0026], [radius, -0.0016, 0.0004], [ring, -0.0011, 0.0004], [ring, 0.0011, 0.0004], [radius, 0.0016, 0.0004], [radius, half, 0.0026], [0, half]], RED);
  bar.rotation.z = Math.PI / 2;
  const whole = new Group().add(bar);
  whole.name = BAR_NAME;
  return whole;
});

/** Height of the inner floor of an item above its origin, at a distance from its axis. */
function floorOf(item: Object3D, off: number) {
  const hits = meet(item, new Vector3(off, 1, 0.0003), new Vector3(off, 0, 0.0003)), under = Math.max(...hits);
  // The next surface above the underside.
  return 1 - Math.max(...hits.filter((distance) => distance < under - 1e-5));
}

/** A hotplate that stirs. What it holds gets a stirring bar, if the bar fits. */
export class Hotplate extends Gear {
  /** Height of the plate. */
  override readonly top = TOP;
  override readonly surface = area(PLATE, PLATE);
  private readonly lamp: MeshStandardMaterial;
  private bar = stirringBar().clone();
  private readonly shares = { heat: 0, stir: 0 };

  constructor() {
    super();
    this.build(design().clone());
    const lamp = this.getObjectByName("lamp") as Mesh;
    // Each hotplate lights its own.
    this.lamp = lamp.material = LAMP.clone();
    this.heat = this.stir = 0;
  }

  /** How far the heat is turned up, from 0 to 1. */
  get heat() { return this.shares.heat; }
  set heat(value: number) {
    this.turn("heat", value);
    this.lamp.emissiveIntensity = 1.6 * this.heat;
  }

  /** How fast it stirs, from 0 to 1 for 1500 turns a minute. */
  get stir() { return this.shares.stir; }
  set stir(value: number) { this.turn("stir", value); }

  /** Stands an item on the middle of the plate. */
  hold(item: Object3D) {
    this.bar.removeFromParent();
    this.add(item);
    item.position.set(0, TOP, 0);
    // A round floor would touch the ends of the bar first.
    const height = Math.max(floorOf(item, 0) + BAR.ring, floorOf(item, BAR.half - 0.0005) + BAR.radius);
    const [room = 0] = meet(item, new Vector3(0, height, 0), new Vector3(1, height, 0));
    if (room > BAR.half) item.add(this.bar);
    this.bar.position.y = height;
  }

  /** Turns the stirring bar. Call it every frame. */
  update(seconds: number) { this.bar.rotation.y -= this.stir * FASTEST * 2 * Math.PI * seconds; }

  override copy(source: this, recursive = true) {
    super.copy(source, recursive);
    this.heat = source.heat;
    this.stir = source.stir;
    this.bar = this.getObjectByName(BAR_NAME) as Group | undefined ?? this.bar;
    return this;
  }

  override dispose() {
    super.dispose();
    this.lamp.dispose();
  }

  private turn(name: "heat" | "stir", value: number) {
    this.shares[name] = share(value);
    this.getObjectByName(name)!.rotation.y = TURN * (1 - 2 * this.shares[name]);
  }
}
