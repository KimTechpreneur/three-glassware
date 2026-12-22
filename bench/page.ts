// Sets up a bench of vessels and times its frames for run.mjs.
import { Mesh, Vector3, type Texture } from "three";
import { Beaker, Burette, ConicalFlask, Pipette, Pour, type OpenVessel, type Vessel } from "../src/index.ts";
import { stage } from "../tests/visual/scene.ts";

const KINDS = [Beaker, ConicalFlask, Burette, Pipette];
const PER_ROW = 10;

const { renderer, scene, camera } = stage(1280, 720);
const gl = renderer.getContext(), pixel = new Uint8Array(4);
let step = (_time: number) => {};

function setUp(count: number, pouring: boolean) {
  for (const object of [...scene.children]) {
    scene.remove(object);
    (object as Vessel).dispose();
  }
  const rows = Math.ceil(count / PER_ROW), wide = Math.min(count, PER_ROW);
  const all = Array.from({ length: count }, (_, i) => {
    const vessel = new KINDS[i % KINDS.length]();
    vessel.position.set((i % PER_ROW - (wide - 1) / 2) * 0.13, 0.1, -Math.floor(i / PER_ROW) * 0.16);
    vessel.volume = vessel.capacity / 2;
    vessel.color.setHSL(i / count, 0.7, 0.4);
    scene.add(vessel);
    if (!pouring) return { vessel };
    // The catcher stays out of the scene, so draw calls count the vessels asked for.
    const catcher = new ConicalFlask();
    catcher.position.copy(vessel.position).setY(-0.2);
    const pour = new Pour(vessel, catcher);
    scene.add(pour);
    if ("open" in vessel) vessel.open = 1;
    return { vessel, catcher, pour, lip: vessel.position.clone() };
  });
  step = (time) => {
    for (const { vessel, catcher, pour, lip } of all) {
      if (!pour) continue;
      // Keep them full and moving, so levels are worked out afresh every frame.
      vessel.volume = vessel.capacity * 0.75;
      catcher.volume = 20;
      if (!("open" in vessel)) (vessel as OpenVessel).tip(1.2 + 0.05 * Math.sin(time), lip);
      pour.update(1 / 60);
    }
  };
  const depth = Math.max(wide * 0.13, rows * 0.16);
  const target = new Vector3(0, 0.2, -(rows - 1) * 0.08);
  camera.position.set(0.05, 0.5, 1).setLength(Math.max(1.2, depth * 1.4)).add(target);
  camera.lookAt(target);
}

/** Texture memory in megabytes, with mipmaps. */
function textures() {
  const maps = new Set<Texture>();
  scene.traverse((part) => { if (part instanceof Mesh && part.material.map) maps.add(part.material.map); });
  const bytes = ({ image }: Texture) => ((image as HTMLCanvasElement).width * (image as HTMLCanvasElement).height * 4 * 4) / 3;
  return [...maps].reduce((sum, map) => sum + bytes(map), 0) / 2 ** 20;
}

const median = (times: number[]) => times.sort((a, b) => a - b)[times.length >> 1];

/** Median time spent in script, and until the picture is drawn, over at most `frames` frames or about 2 s. */
async function time(frames: number) {
  const script: number[] = [], whole: number[] = [], end = performance.now() + 2000;
  for (let i = -10; i < frames && (i < 10 || performance.now() < end); i++) {
    await new Promise(requestAnimationFrame);
    const start = performance.now();
    step(i / 20);
    renderer.render(scene, camera);
    const sent = performance.now();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    if (i < 0) continue;
    script.push(sent - start);
    whole.push(performance.now() - start);
  }
  return { script: median(script), whole: median(whole) };
}

const info = gl.getExtension("WEBGL_debug_renderer_info");
const chip = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "unknown";
const count = () => ({ draws: renderer.info.render.calls, triangles: renderer.info.render.triangles, textures: textures() });

Object.assign(window, { setUp, time, count, chip, ready: true });
