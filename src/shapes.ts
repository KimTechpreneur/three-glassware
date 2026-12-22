import {
  CylinderGeometry, DoubleSide, LatheGeometry, Mesh, MeshBasicMaterial, TorusGeometry, Vector2, type BufferGeometry,
  type Material, type Texture,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { GLASS, drawn, type Faces } from "./materials.ts";
import type { Profile } from "./volume.ts";

const INK = "#0b1640";
const PRINT = "#f7f9ff";
const FONT = "system-ui, sans-serif";

/** What is further inside is drawn first. */
const ORDER = { farGlass: 0, liquid: 1, nearGlass: 2, print: 3 };

export const turned = (profile: Profile, sides: number) => new LatheGeometry(profile.map(([r, h]) => new Vector2(r, h)), sides);

export function seeThroughMesh(shape: BufferGeometry, { front, back, fit }: Faces) {
  if (fit && shape instanceof LatheGeometry) shape = new LatheGeometry(fit(shape.parameters.points), 64);
  const far = new Mesh(shape, back), near = new Mesh(shape, front);
  far.renderOrder = fit ? ORDER.liquid : ORDER.farGlass;
  near.renderOrder = fit ? ORDER.liquid : ORDER.nearGlass;
  far.add(near);
  return far;
}

export const glass = (profile: Profile, sides: number) => seeThroughMesh(turned(profile, sides), GLASS);

/** A solid cylinder that points along z, like the parts of a tap. */
export function peg(radius: number, length: number, z: number, material: Material, sides = 24) {
  const mesh = new Mesh(new CylinderGeometry(radius, radius, length, sides), material);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.z = z;
  return mesh;
}

export const block = (width: number, height: number, depth: number, round: number, material: Material) =>
  new Mesh(new RoundedBoxGeometry(width, height, depth, 3, round), material);

export function hoop(radius: number, thickness: number, y: number, material: Material) {
  const mesh = new Mesh(new TorusGeometry(radius, thickness, 10, 40), material);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.y = y;
  return mesh;
}

/** Ink on the front of round glass between two heights, with the radius of the glass at each. */
function print([topRadius, top]: Profile[number], [bottomRadius, bottom]: Profile[number], arc: number, map: Texture) {
  const mesh = new Mesh(new CylinderGeometry(topRadius, bottomRadius, top - bottom, 24, 1, true, -arc / 2, arc),
    new MeshBasicMaterial({ map, transparent: true, toneMapped: false, depthWrite: false, side: DoubleSide, forceSinglePass: true }));
  mesh.position.y = (top + bottom) / 2;
  mesh.renderOrder = ORDER.print;
  return mesh;
}

/** Volume lines, each at the height that `level` gives. */
export function graduations(marks: number[], level: (volume: number) => number, top: Profile[number], bottom: Profile[number], arc: number) {
  return print(top, bottom, arc, drawn(512, 512, (g) => {
    g.strokeStyle = g.fillStyle = PRINT;
    g.shadowColor = "rgba(11,22,64,.75)";
    g.shadowBlur = 6;
    g.lineWidth = 7;
    g.font = `600 40px ${FONT}`;
    g.textBaseline = "middle";
    for (const volume of marks) {
      const y = (512 * (top[1] - level(volume))) / (top[1] - bottom[1]);
      g.beginPath();
      g.moveTo(150, y);
      g.lineTo(270, y);
      g.stroke();
      g.fillText(volume === marks.at(-1) ? `${volume} cm³` : String(volume), 290, y);
    }
  }));
}

/** A burette scale with a line every 0.1 cm³ and a number every 1 cm³, read downwards from 0. */
export function fineScale(capacity: number, radius: number, top: number, bottom: number) {
  const height = 4096, inside = (y: number, edge: number) => Math.min(height - edge, Math.max(edge, y));
  return print([radius, top], [radius, bottom], 2.1, drawn(192, height, (g) => {
    g.strokeStyle = g.fillStyle = INK;
    g.font = `600 36px ${FONT}`;
    g.textAlign = "right";
    g.textBaseline = "middle";
    for (let i = 0; i <= capacity * 10; i++) {
      const y = (i * height) / (capacity * 10), whole = i % 10 === 0;
      g.lineWidth = whole ? 5 : 2.2;
      g.beginPath();
      g.moveTo(192, inside(y, 3));
      g.lineTo(whole ? 96 : i % 5 ? 146 : 122, inside(y, 3));
      g.stroke();
      if (whole) g.fillText(String(i / 10), 86, inside(y, 20));
    }
  }));
}

/** Small lettering, such as the capacity on a pipette. */
export function lettering(text: string, radius: number, y: number, height: number, arc: number) {
  return print([radius, y + height / 2], [radius, y - height / 2], arc, drawn(256, 128, (g) => {
    g.fillStyle = INK;
    g.font = `600 62px ${FONT}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, 128, 64, 250);
  }));
}
