import { Group, Vector3, type Object3D } from "three";
import { remembered } from "../item.ts";
import { fused, solid } from "../shapes.ts";
import { share } from "../tip-vessel.ts";
import { Gear } from "./gear.ts";
import { BLACK, BRASS, cut, IRON, knob, ring, STEEL } from "./parts.ts";

/** Heights of the mouth and of the pipe that brings the gas, and half the width of the tube, in metres. */
const HEIGHT = 0.155;
const PIPE = 0.034;
const TUBE = 0.007;
/** Where the air collar begins, and the height of its windows. */
const COLLAR = 0.046;
const WINDOW = 0.009;
/** How far the valve turns from closed to fully open. */
const TURN = 1.5 * Math.PI;

const design = remembered(() => {
  const base = solid([
    [0, 0.0015], [0.036, 0.0015], [0.037, 0, 0.0006], [0.042, 0, 0.0015], [0.042, 0.007, 0.004], [0.02, 0.013, 0.02], [0.0125, 0.024, 0.01], [0.0125, 0.027, 0.001], [0, 0.027],
  ], IRON);
  const body = solid([[0.009, 0.0255], [0.0098, 0.0255, 0.0006], [0.0098, COLLAR - 0.002, 0.001], [0.0055, COLLAR, 0.001], [0.0026, COLLAR + 0.004, 0.004], [0.0016, COLLAR + 0.011], [0, COLLAR + 0.011]], BRASS);
  // Three ridges that keep a hose on.
  const ridges = [0.02, 0.026, 0.032].flatMap((x) => [[0.0038, x], [0.0052, x + 0.0004, 0.0004], [0.0038, x + 0.0058]] as const);
  const tail = solid([[0.0062, 0], [0.0062, 0.016, 0.0008], [0.0038, 0.0165, 0.0006], ...ridges, [0.0038, 0.0405, 0.0006], [0.0024, 0.0405, 0.0004], [0.0024, 0.03]], BRASS);
  const stem = solid([[0.0062, 0], [0.0062, 0.0145, 0.0008], [0.003, 0.015], [0.003, 0.024]], BRASS), end = solid([[0.0025, 0.031], [0, 0.031]], BLACK);
  for (const [part, side] of [[tail, 1], [end, 1], [stem, -1]] as const) {
    part.rotation.z = (side * Math.PI) / 2;
    part.position.y = PIPE;
  }
  // Two windows, front and back, let air in and show the jet.
  const inner = TUBE + 0.0001, outer = 0.0102, high = COLLAR + 0.005 + WINDOW, sides = [-0.95, Math.PI - 0.95].map((from) => ring(inner, outer, from, from + 1.9));
  const collar = [
    [ring(inner - 0.002, outer), COLLAR, 0.005], ...sides.map((side) => [side, COLLAR + 0.005, WINDOW] as const), [ring(inner, outer), high, 0.007],
  ] as const;
  const rings = collar.map(([shape, y, tall]) => {
    const part = cut(shape, tall, STEEL, 0.0004);
    part.position.y = y;
    return part;
  });
  const tube = solid([
    [TUBE - 0.0014, 0.08], [TUBE - 0.0014, high], [TUBE, high], [TUBE, HEIGHT - 0.012, 0.003], [TUBE + 0.0014, HEIGHT - 0.0095, 0.002], [TUBE + 0.0014, HEIGHT, 0.0006], [TUBE - 0.0014, HEIGHT, 0.0006],
    [TUBE - 0.0014, 0.079],
  ], STEEL);
  const depth = solid([[TUBE - 0.0014, 0.082], [0, 0.082]], BLACK), valve = new Group().add(knob(0.0095, 0.011));
  valve.name = "valve";
  valve.rotation.z = -Math.PI / 2;
  valve.position.set(0.022, PIPE, 0);
  return new Group().add(base, fused(body, tail, stem), fused(tube, ...rings), fused(end, depth), valve);
});

/** A Bunsen burner without its flame. */
export class BunsenBurner extends Gear {
  private readonly valve: Object3D;
  private flow = 0;

  constructor() {
    super();
    const parts = design().clone();
    this.valve = parts.getObjectByName("valve")!.children[0];
    this.build(parts);
  }

  /** How far the gas is turned on, from 0 to 1. */
  get gas() { return this.flow; }
  set gas(value: number) {
    this.flow = share(value);
    this.valve.rotation.y = this.flow * TURN;
  }

  /** World position of the middle of the mouth, where a flame stands. */
  get flame() {
    this.updateWorldMatrix(true, false);
    return this.localToWorld(new Vector3(0, HEIGHT, 0));
  }

  override copy(source: this, recursive = true) {
    this.gas = source.gas;
    return super.copy(source, recursive);
  }
}
