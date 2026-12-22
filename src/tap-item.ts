import { Group } from "three";
import { remembered, TipItem, type Design } from "./item.ts";
import { RED, RUBBER, WHITE } from "./materials.ts";
import { outline } from "./outline.ts";
import { fused, glass, solid } from "./shapes.ts";

/** Glass sleeve of a stopcock from ISO 4785, along the axis of the tap with the lever's side up. */
const sleeve = remembered(() => {
  const shape = glass(outline([
    [0.0056, 0], [0.0056, -0.014], [0.0074, -0.014, 0.0008], [0.0074, -0.0115, 0.0008], [0.0068, -0.0105, 0.001], [0.0074, 0.0105, 0.001], [0.0084, 0.0118, 0.0008],
    [0.0084, 0.0145, 0.0008], [0.0056, 0.0145], [0.0056, 0],
  ]));
  shape.rotation.x = Math.PI / 2;
  return shape;
});

/** The part that turns: a plug with a hole across it, held by a washer and a nut, and a lever. */
const key = remembered(() => {
  const lever = solid([[0, -0.024], [0.0056, -0.024, 0.0052], [0.0044, -0.012, 0.012], [0.0064, 0, 0.012], [0.0044, 0.012, 0.012], [0.0056, 0.024, 0.0052], [0, 0.024]], WHITE);
  lever.rotation.z = Math.PI / 2;
  lever.scale.z = 0.55;
  lever.position.y = 0.0242;
  const hole = solid([[0, -0.0052], [0.0014, -0.0052], [0.0014, 0.0052], [0, 0.0052]], RUBBER);
  hole.rotation.z = Math.PI / 2;
  const plug = solid([[0, -0.0165], [0.0045, -0.0165], [0.0055, 0.0145], [0.0086, 0.015, 0.0005], [0.0086, 0.0185, 0.0014], [0.0042, 0.0198, 0.002], [0.0042, 0.023]], WHITE);
  const washer = solid([[0.003, -0.0168], [0.0077, -0.0168, 0.0008], [0.0077, -0.0144, 0.0008], [0.003, -0.0144]], RUBBER);
  const nut = solid([[0, -0.0255], [0.0064, -0.0255, 0.0012], [0.0072, -0.0172, 0.0008], [0, -0.0168]], RED);
  const parts = new Group().add(fused(plug, lever), fused(washer, hole), nut);
  parts.rotation.x = Math.PI / 2;
  return new Group().add(parts);
});

/** An item that empties through a tap. */
export abstract class TapItem extends TipItem {
  private readonly key = key().clone();

  /** `tap` is the height of the tap's axis above the tip. */
  constructor(size: number, design: Design, fastest: number, tap: number) {
    super(size, design, fastest);
    const around = sleeve().clone();
    around.position.y = this.key.position.y = tap;
    this.build(around, this.key);
  }

  /** How far the tap is turned, from 0 closed to 1. A small opening lets out single drops. */
  override get open() { return super.open; }
  override set open(share: number) {
    super.open = share;
    this.key.rotation.z = super.open * (Math.PI / 2);
  }
}
