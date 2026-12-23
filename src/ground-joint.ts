import { DoubleSide, Group, MeshStandardMaterial } from "three";
import { GLASS } from "./materials.ts";
import { outline, type Corner } from "./outline.ts";
import { seeThroughMesh, sixSided, solid } from "./shapes.ts";

/** Ground joints of ISO 383: greatest bore and length in metres. All of them narrow by a tenth of their length. */
const JOINTS = {
  "12/21": [0.0125, 0.021], "14/15": [0.0145, 0.015], "14/23": [0.0145, 0.023], "19/26": [0.0188, 0.026], "24/29": [0.024, 0.029], "29/32": [0.0292, 0.032],
} as const;
export type Joint = keyof typeof JOINTS;

const GROUND = new MeshStandardMaterial({ color: "#eef2f8", roughness: 1, transparent: true, opacity: 0.3, depthWrite: false, side: DoubleSide });

const sizes = (joint: Joint) => {
  const [bore, length] = JOINTS[joint];
  return { wide: bore / 2, narrow: (bore - length / 10) / 2, length };
};

/** The top of a neck that takes a stopper, for `blown`, and its matt inside. `neck` is the outer radius below it. */
export function socket(joint: Joint, neck: number, top: number, thick: number) {
  const { wide, narrow, length } = sizes(joint), low = top - length, collar = wide + thick * 1.25;
  const inner: Corner[] = [[neck - thick, low - 0.008, 0.008], [narrow, low, 0.004], [wide, top, 0.0004]];
  const outer: Corner[] = [
    [neck, low - 0.006, 0.01], [collar, low + 0.004, 0.012], [collar, top - 0.0055, 0.002], [collar + 0.0013, top - 0.004, 0.0012], [collar + 0.0013, top, 0.0009],
  ];
  return { inner, outer, ground: solid([[narrow, low + 0.001], [wide - 0.00004, top - 0.0004]], GROUND) };
}

/** A solid glass stopper with a six sided head, for a socket whose rim is at `top`. */
export function stopper(joint: Joint, top: number) {
  const { wide, narrow, length } = sizes(joint), flat = wide * 1.35, head = wide * 0.75;
  const glass = seeThroughMesh(sixSided(outline([
    [0, -length], [narrow, -length, 0.0012], [wide, 0, 0.001], [wide * 0.72, wide * 0.32, wide * 0.2], [flat, head, 0.002], [flat, head + flat, 0.0018], [0, head + flat * 1.03],
  ]), wide * 1.02, flat), GLASS);
  glass.position.y = top;
  return new Group().add(glass);
}
