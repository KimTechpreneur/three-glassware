// What pictures have to show, whatever else changes in them.
import { Color, Vector3, type Object3D } from "three";
import { Beaker, Burette, ConicalFlask, Pipette } from "../../src/index.ts";
import type { stage } from "./scene.ts";

const WHITE = "#ffffff", GREY = "#808080", DARK = "#0b1412", GREEN = "#14532d", PINK = "#d3126b";

/** Every whole number from `from` up to `to`. */
const span = (from: number, to: number) => Array.from({ length: Math.round(to - from) }, (_, i) => Math.round(from) + i);
const contrast = (one: number, other: number) => Math.max(one, other) / Math.min(one, other);

type Numbered = typeof Beaker | typeof ConicalFlask | typeof Pipette;

function fill(Kind: Numbered, volume: number, color: string) {
  const made = new Kind();
  made.volume = volume;
  made.color.set(color);
  return made;
}

/** Looks at a few things closely and lists what is wrong. */
export function looks({ renderer, scene, camera }: ReturnType<typeof stage>) {
  const { width, height } = renderer.domElement, problems: string[] = [];
  const pen = Object.assign(document.createElement("canvas"), { width, height }).getContext("2d", { willReadFrequently: true })!;

  /** Draws `thing` on a plain page, seen from `away` metres in front of height `y` and `up` metres above it. By itself a pixel is half a millimetre, as on a coarse screen. */
  function see(thing: Object3D, page: string, y: number, away = 0.32, up = 0) {
    const before = renderer.getClearColor(new Color()), color = new Color();
    camera.position.set(0, y + up, away);
    camera.lookAt(0, y, 0);
    renderer.setClearColor(page);
    scene.add(thing);
    renderer.render(scene, camera);
    scene.remove(thing);
    renderer.setClearColor(before);
    pen.drawImage(renderer.domElement, 0, 0);
    const { data } = pen.getImageData(0, 0, width, height);
    const rgb = (column: number, row: number) => data.subarray(4 * (width * row + column), 4 * (width * row + column) + 3);
    /** Brightness as contrast is measured by. */
    const bright = (column: number, row: number) => {
      const [r, g, b] = rgb(column, row);
      color.setRGB(r / 255, g / 255, b / 255, "srgb");
      return 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b + 0.05;
    };
    const find = (place: Vector3) => {
      const { x, y } = place.project(camera);
      return [Math.floor(((x + 1) * width) / 2), Math.floor(((1 - y) * height) / 2)];
    };
    return { rgb, bright, find, pixel: (2 * away * Math.tan((camera.fov * Math.PI) / 360)) / height };
  }

  /** Reads water in a burette at eye level, by what stands out most from the liquid further down. */
  function meniscus() {
    const burette = new Burette();
    burette.reading = 23.55;
    const higher = burette.level;
    burette.reading = 24.55;
    const { level } = burette, ml = higher - level;
    // Turned until the marks leave the middle free.
    burette.rotation.y = Math.PI / 2;
    for (const page of [WHITE, "#1b2230"]) {
      const { rgb, pixel } = see(burette, page, level, 0.1), reach = Math.round((0.4 * ml) / pixel);
      const sums = span(height / 2 - reach, height / 2 + reach).map((row) => rgb(width / 2, row).reduce((sum, part) => sum + part));
      const apart = sums.map((sum) => Math.abs(sum - sums[sums.length - 1])), off = ((reach - apart.indexOf(Math.max(...apart)) - 0.5) * pixel) / ml;
      if (Math.abs(off) > 0.05) problems.push(`water in a burette on ${page} reads ${off.toFixed(3)} mL too high`);
    }
    burette.color.set(PINK);
    const { bright, pixel } = see(burette, GREY, level, 0.1), rows = span(height / 2 - 0.0045 / pixel, height / 2 - 0.003 / pixel);
    const sharp = Math.max(...rows.map((row) => contrast(bright(width / 2, row), bright(width / 2, row + 2))));
    if (sharp < 2) problems.push(`the rim of a curved surface is a blur, ${sharp.toFixed(2)} to 1`);
  }

  /** The far and near edge of a surface at eye level make one line without dots. */
  function waterline() {
    for (const page of [GREY, DARK]) for (const up of [0.0015, 0.002]) {
      const filled = fill(Beaker, 125, GREEN);
      // The marks go to the back.
      filled.rotation.y = Math.PI;
      const { bright, pixel } = see(filled, page, filled.level + up), line = height / 2 + up / pixel;
      const jump = (column: number, row: number) => Math.abs(2 * bright(column, row) - bright(column - 1, row) - bright(column + 1, row)) / bright(column, row);
      const rough = Math.max(...span(line - 5, line + 5).flatMap((row) => span(width / 2 - 17, width / 2 + 17).map((column) => jump(column, row))));
      if (rough > 0.12) problems.push(`the water line on ${page} has dots, ${rough.toFixed(2)}`);
    }
  }

  /** Seen along its mouth, a tipped beaker shows nothing of the liquid higher up. */
  function mouth() {
    let dots = 0;
    for (const aside of [-0.002, -0.001, 0]) {
      const tipped = fill(Beaker, 60, PINK);
      tipped.rotation.z = 1.3;
      const { x, y } = tipped.localToWorld(new Vector3(0, 0.095, 0));
      tipped.position.x = aside - x;
      const { level } = tipped, wet = see(tipped, WHITE, y);
      tipped.volume = 0;
      const dry = see(tipped, WHITE, y);
      for (const row of span(0, height / 2 + (y - level) / wet.pixel - 24)) for (const column of span(0, width))
        if (contrast(wet.bright(column, row), dry.bright(column, row)) > 1.1) dots++;
    }
    if (dots > 2) problems.push(`${dots} dots of liquid run up the mouth of a tipped beaker`);
  }

  /** The number of a mark stands out from what is right above it, on a coarse screen. White ink has to stand out from what is below too. */
  function number(Kind: Numbered, volume: number, color: string, mark: number, page: string, up = 0, white = false) {
    const filled = fill(Kind, volume, color), { level } = fill(Kind, mark, color);
    const [x, y, z] = Kind === Pipette ? [0, level, 0.0108] : [0.0112, 0.045, 0.0335], place = new Vector3(x, level, z);
    if (white) filled.marks.set("#f2f7f5");
    const { bright, find } = see(filled, page, y, 0.32, up), [column, row] = find(place), across = span(column - 8, column + 9);
    for (const [beside, from, to] of white ? [[row - 7, row - 4, row + 1], [row + 7, row, row + 5]] : [[row - 7, row - 4, row + 5]]) {
      const ground = across.map((x) => bright(x, beside)).sort((a, b) => a - b)[8];
      const most = Math.max(...span(from, to).flatMap((y) => across.map((x) => contrast(bright(x, y), ground))));
      if (most < 3) problems.push(`"${mark}" on ${color} and ${page} stands out by ${most.toFixed(2)} to 1${white ? " in white" : ""}`);
    }
  }

  meniscus();
  waterline();
  mouth();
  for (const color of ["salmon", "mediumseagreen", "darkorange", "#6fa8dc", "teal"]) number(Beaker, 160, color, 100, WHITE);
  for (const color of ["salmon", "mediumseagreen", "darkorange", "#6fa8dc", "teal", "gold"]) number(Beaker, 160, color, 100, GREY);
  // Half in front of the surface, and half in front of the page.
  for (const page of [GREY, DARK]) number(Beaker, 90, GREEN, 200, page, 0.145);
  // On a dark page bright liquid is darker than its colour, above all in front of its surface and at the foot of a flask.
  number(ConicalFlask, 150, "darkorange", 200, DARK, 0.1);
  number(ConicalFlask, 150, "gold", 50, DARK);
  // White ink across the edge of a surface, which is lighter than the liquid below it.
  for (const up of [0.03, 0.05, 0.08]) number(Beaker, 150, PINK, 150, DARK, up, true);
  // The curved surface in a narrow tube is no mirror. With 15.2 mL it crosses the number on the bulb.
  number(Pipette, 15.2, PINK, 15, DARK, 0.011, true);
  return problems;
}
