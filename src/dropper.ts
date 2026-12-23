import { MathUtils, Mesh } from "three";
import { remembered, TipItem } from "./item.ts";
import { RUBBER } from "./materials.ts";
import { COARSE, outline } from "./outline.ts";
import { glass, reshaped } from "./shapes.ts";

/** Glass of a Pasteur pipette of ISO 7712 in metres: its length, where the narrow tip ends, and the radius outside and inside. */
const LENGTH = 0.145;
const TIP = 0.045;
const PIPE = 0.0035;
const BORE = 0.0026;

const design = remembered(() => {
  const inside = outline([[0.0005, 0], [0.0008, TIP, 0.02], [BORE, TIP + 0.012, 0.01], [BORE, LENGTH - 0.012]], COARSE);
  const wall = outline([
    [0.0005, 0], [0.0009, 0, 0.0002], [0.0014, TIP, 0.02], [PIPE, TIP + 0.0125, 0.01], [PIPE, LENGTH, 0.0004], [BORE, LENGTH, 0.0004], [BORE, TIP + 0.012, 0.01], [0.0008, TIP, 0.02], [0.0005, 0],
  ]);
  return { inside, wall, parts: [glass(wall)] };
});

/** Two fingers press the bulb flatter along x, and it gives way along z. The collar round the glass keeps its shape. */
const teat = remembered(() => {
  const profile = outline([
    [0.0033, LENGTH - 0.011], [0.0058, LENGTH - 0.011, 0.0009], [0.0058, LENGTH - 0.0065, 0.0012], [0.0047, LENGTH - 0.005, 0.0015], [0.0047, LENGTH + 0.004, 0.006], [0.0066, LENGTH + 0.011, 0.012],
    ...[0.015, 0.018, 0.021].map((y) => [0.0066, LENGTH + y] as const), [0.0066, LENGTH + 0.031, 0.0064], [0, LENGTH + 0.031],
  ]);
  const shape = reshaped(profile, () => {}), pressed = reshaped(profile, (point) => {
    const share = Math.sin(Math.PI * MathUtils.clamp((point.y - LENGTH - 0.002) / 0.034, 0, 1));
    point.x *= 1 - 0.62 * share;
    point.z *= 1 + 0.2 * share;
  });
  shape.morphAttributes = { position: [pressed.attributes.position], normal: [pressed.attributes.normal] };
  return new Mesh(shape, RUBBER);
});

/** A dropper with a rubber teat, for up to 1.5 mL. `open` squeezes the teat, and a little lets out single drops. Its origin is the tip. */
export class Dropper extends TipItem {
  private readonly teat = teat().clone();

  constructor() {
    super(1.5, design(), 1);
    this.build(this.teat);
  }

  override get open() { return super.open; }
  override set open(share: number) {
    super.open = share;
    this.teat.morphTargetInfluences![0] = super.open;
  }
}
