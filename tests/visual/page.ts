// Draws one case the same way every time, compares pictures and reads a burette for run.mjs.
import { Box3, Color, Vector3 } from "three";
import { Burette } from "../../src/index.ts";
import { seeded } from "../property/forall.ts";
import { CASES } from "./cases.ts";
import { stage } from "./scene.ts";

/** A channel may differ by this much, out of 255, before its pixel counts as changed. */
const NOISE = 16;

const { renderer, scene, camera } = stage(240, 320);

function shoot(name: string) {
  Math.random = seeded(1);
  const { framed, around = [], step } = CASES[name]();
  scene.add(...framed, ...around);
  for (let i = 0; i < 90; i++) step?.(1 / 60);
  scene.updateMatrixWorld();
  const box = new Box3();
  for (const object of framed) box.expandByObject(object);
  const size = box.getSize(new Vector3()), centre = box.getCenter(new Vector3());
  const half = Math.tan((camera.fov * Math.PI) / 360), distance = Math.max(size.y, size.x / camera.aspect) / (1.8 * half);
  camera.position.set(0.1, 0.25, 1).setLength(distance).add(centre);
  camera.lookAt(centre);
  renderer.render(scene, camera);
  const picture = renderer.domElement.toDataURL("image/png");
  scene.remove(...framed, ...around);
  return picture;
}

async function pixels(url: string) {
  const image = Object.assign(new Image(), { src: url });
  await image.decode();
  const canvas = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height });
  const pen = canvas.getContext("2d")!;
  pen.drawImage(image, 0, 0);
  return pen.getImageData(0, 0, image.width, image.height);
}

/** The share of pixels that changed, and a picture with those pixels in red. */
async function compare(stored: string, drawn: string) {
  const [before, after] = await Promise.all([pixels(stored), pixels(drawn)]);
  if (before.width !== after.width || before.height !== after.height) return { share: 1, marked: drawn };
  let changed = 0;
  for (let i = 0; i < after.data.length; i += 4) {
    if ([0, 1, 2].every((c) => Math.abs(after.data[i + c] - before.data[i + c]) <= NOISE)) continue;
    changed++;
    after.data.set([255, 0, 0, 255], i);
  }
  const canvas = Object.assign(document.createElement("canvas"), { width: after.width, height: after.height });
  canvas.getContext("2d")!.putImageData(after, 0, 0);
  return { share: changed / (after.width * after.height), marked: canvas.toDataURL("image/png") };
}

/** Reads water in a burette at eye level, by what stands out most from the liquid further down. Returns how many mL too high that is. */
async function misread(ground: string) {
  const burette = new Burette(), distance = 0.1;
  burette.reading = 23.55;
  const higher = burette.level;
  burette.reading = 24.55;
  const { level } = burette, ml = higher - level;
  // Turned until the marks leave the middle free.
  burette.rotation.y = Math.PI / 2;
  scene.add(burette);
  camera.position.set(0, level, distance);
  camera.lookAt(0, level, 0);
  const before = renderer.getClearColor(new Color());
  renderer.setClearColor(ground);
  renderer.render(scene, camera);
  renderer.setClearColor(before);
  scene.remove(burette);
  const { data, width, height } = await pixels(renderer.domElement.toDataURL("image/png"));
  const row = (2 * distance * Math.tan((camera.fov * Math.PI) / 360)) / height, reach = Math.round((0.4 * ml) / row);
  const bright = Array.from({ length: 2 * reach }, (_, i) => {
    const at = 4 * (width * (height / 2 - reach + i) + width / 2);
    return data[at] + data[at + 1] + data[at + 2];
  });
  const apart = bright.map((value) => Math.abs(value - bright[bright.length - 1]));
  return ((reach - apart.indexOf(Math.max(...apart)) - 0.5) * row) / ml;
}

Object.assign(window, { names: Object.keys(CASES), shoot, compare, misread, ready: true });
