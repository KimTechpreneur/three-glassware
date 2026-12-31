// Draws one case the same way every time, and compares and looks at pictures for run.mjs.
import { Box3, Vector3 } from "three";
import { seeded } from "../property/forall.ts";
import { CASES } from "./cases.ts";
import { looks } from "./looks.ts";
import { stage } from "./scene.ts";

/** A channel may differ by this much, out of 255, before its pixel counts as changed. */
const NOISE = 16;

const drawing = stage(240, 320), { renderer, scene, camera } = drawing;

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

Object.assign(window, { names: Object.keys(CASES), shoot, compare, looks: () => looks(drawing), ready: true });
