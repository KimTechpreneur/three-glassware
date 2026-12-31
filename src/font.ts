import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RedFormat } from "three";
import { outline, type Corner } from "./outline.ts";

/** Pen strokes on a grid where capitals are 1 tall, in the plain style of ISO 3098 that glassware is marked in. */
const GLYPHS: Record<string, Corner[][]> = {
  "0": [[[0, 0.5], [0, 1, 0.25], [0.5, 1, 0.25], [0.5, 0, 0.25], [0, 0, 0.25], [0, 0.5]]],
  "1": [[[0.06, 0.78], [0.3, 1], [0.3, 0]]],
  "2": [[[0, 0.76], [0, 1, 0.24], [0.5, 1, 0.25], [0.5, 0.6, 0.2], [0, 0], [0.52, 0]]],
  "3": [[[0, 0.8], [0, 1, 0.2], [0.46, 1, 0.22], [0.46, 0.55, 0.22], [0.2, 0.55]], [[0.2, 0.55], [0.5, 0.55, 0.25], [0.5, 0, 0.27], [0, 0, 0.23], [0, 0.22]]],
  "4": [[[0.3, 1], [0, 0.24], [0.54, 0.24]], [[0.4, 0.52], [0.4, 0]]],
  "5": [[[0.46, 1], [0.07, 1], [0.03, 0.54], [0.12, 0.62, 0.1], [0.5, 0.62, 0.26], [0.5, 0, 0.26], [0, 0, 0.24], [0, 0.18]]],
  "6": [[[0, 0.3], [0, 0.61, 0.25], [0.5, 0.61, 0.25], [0.5, 0, 0.25], [0, 0, 0.25], [0, 0.3]], [[0, 0.3], [0, 0.6, 0.5], [0.38, 1]]],
  "7": [[[0, 1], [0.5, 1], [0.17, 0]]],
  "8": [
    [[0.25, 0.54], [0.46, 0.54, 0.21], [0.46, 1, 0.21], [0.04, 1, 0.21], [0.04, 0.54, 0.21], [0.25, 0.54]],
    [[0.25, 0.54], [0.5, 0.54, 0.25], [0.5, 0, 0.25], [0, 0, 0.25], [0, 0.54, 0.25], [0.25, 0.54]],
  ],
  "9": [[[0.5, 0.7], [0.5, 0.39, 0.25], [0, 0.39, 0.25], [0, 1, 0.25], [0.5, 1, 0.25], [0.5, 0.7]], [[0.5, 0.7], [0.5, 0.4, 0.5], [0.12, 0]]],
  "A": [[[0, 0], [0.28, 1], [0.56, 0]], [[0.09, 0.32], [0.47, 0.32]]],
  "C": [[[0.5, 0.78], [0.5, 1, 0.22], [0, 1, 0.25], [0, 0, 0.25], [0.5, 0, 0.22], [0.5, 0.22]]],
  "E": [[[0.45, 1], [0, 1], [0, 0], [0.45, 0]], [[0, 0.52], [0.38, 0.52]]],
  "I": [[[0, 0], [0, 1]]],
  "L": [[[0, 1], [0, 0], [0.45, 0]]],
  "N": [[[0, 0], [0, 1], [0.52, 0], [0.52, 1]]],
  "O": [[[0, 0.5], [0, 1, 0.29], [0.58, 1, 0.29], [0.58, 0, 0.29], [0, 0, 0.29], [0, 0.5]]],
  "S": [[[0.48, 0.8], [0.48, 1, 0.2], [0, 1, 0.23], [0, 0.54, 0.23], [0.5, 0.54, 0.25], [0.5, 0, 0.25], [0, 0, 0.2], [0, 0.2]]],
  "a": [[[0.44, 0.68], [0.44, 0]], [[0.44, 0.34], [0.44, 0.68, 0.22], [0, 0.68, 0.22], [0, 0, 0.22], [0.44, 0, 0.22], [0.44, 0.34]]],
  "m": [[[0, 0], [0, 0.68]], [[0, 0.4], [0, 0.68, 0.18], [0.36, 0.68, 0.18], [0.36, 0]], [[0.36, 0.4], [0.36, 0.68, 0.18], [0.72, 0.68, 0.18], [0.72, 0]]],
  "n": [[[0, 0], [0, 0.68]], [[0, 0.4], [0, 0.68, 0.2], [0.42, 0.68, 0.2], [0.42, 0]]],
  "o": [[[0, 0.34], [0, 0.68, 0.22], [0.44, 0.68, 0.22], [0.44, 0, 0.22], [0, 0, 0.22], [0, 0.34]]],
  "p": [[[0, 0.68], [0, -0.28]], [[0, 0.34], [0, 0.68, 0.22], [0.44, 0.68, 0.22], [0.44, 0, 0.22], [0, 0, 0.22], [0, 0.34]]],
  "r": [[[0, 0], [0, 0.68]], [[0, 0.38], [0, 0.68, 0.22], [0.3, 0.68]]],
  "x": [[[0, 0], [0.42, 0.68]], [[0, 0.68], [0.42, 0]]],
  "°": [[[0, 0.86], [0, 1, 0.14], [0.28, 1, 0.14], [0.28, 0.72, 0.14], [0, 0.72, 0.14], [0, 0.86]]],
  "±": [[[0.25, 0.9], [0.25, 0.4]], [[0, 0.65], [0.5, 0.65]], [[0, 0.15], [0.5, 0.15]]],
  "/": [[[0, 0], [0.36, 1]]],
  ".": [[[0, 0], [0, 0.01]]],
};

/** One cell of the sheet in capital heights, and where a letter's lower left corner sits in it. */
const CELL = { width: 1.24, height: 1.8, left: 0.26, bottom: 0.52 };
const COLUMNS = 8;
const ROWS = 4;
/** Texels to a capital height. */
const FINENESS = 32;
const GAP = 0.24;
const SPACE = 0.42;

/** How far from a stroke the sheet still knows its distance, in capital heights. */
export const REACH = 0.24;
/** Size of the whole sheet in capital heights. */
export const SHEET = [COLUMNS * CELL.width, ROWS * CELL.height] as const;

const names = Object.keys(GLYPHS);
const widthOf = (letter: string) => Math.max(...GLYPHS[letter].flat().map(([x]) => x));

/** Sets words in a row: each letter's box in capital heights from the start of the line, and that box on the sheet. */
export function typeset(words: string) {
  let end = 0;
  const letters = [...words].flatMap((letter) => {
    const start = end;
    if (letter === " ") {
      end += SPACE;
      return [];
    }
    end += widthOf(letter) + GAP;
    const index = names.indexOf(letter), column = index % COLUMNS, row = Math.floor(index / COLUMNS), width = widthOf(letter) + 2 * REACH;
    const u = (column * CELL.width + CELL.left - REACH) / SHEET[0], v = row / ROWS;
    return [{ x: start - REACH, y: -CELL.bottom, width, height: CELL.height, uv: [u, v, u + width / SHEET[0], v + 1 / ROWS] as const }];
  });
  return { letters, width: end - GAP };
}

let sheet: DataTexture | undefined;

/** Every letter once, as the distance to its nearest stroke, so that print stays sharp at any size. All items share it. */
export function font() {
  if (sheet) return sheet;
  const cellWidth = Math.round(CELL.width * FINENESS), cellHeight = Math.round(CELL.height * FINENESS), width = COLUMNS * cellWidth;
  const data = new Uint8Array(width * ROWS * cellHeight), wide = cellWidth / CELL.width, tall = cellHeight / CELL.height;
  names.forEach((name, index) => {
    const left = (index % COLUMNS) * cellWidth, bottom = Math.floor(index / COLUMNS) * cellHeight;
    for (const line of GLYPHS[name].map((corners) => outline(corners, 0.004))) for (let k = 1; k < line.length; k++) {
      const [ax, ay] = line[k - 1], [bx, by] = line[k], dx = bx - ax, dy = by - ay;
      // Only the texels within reach of this piece.
      for (let j = Math.floor((Math.min(ay, by) - REACH + CELL.bottom) * tall); j < (Math.max(ay, by) + REACH + CELL.bottom) * tall; j++) {
        for (let i = Math.floor((Math.min(ax, bx) - REACH + CELL.left) * wide); i < (Math.max(ax, bx) + REACH + CELL.left) * wide; i++) {
          const x = (i + 0.5) / wide - CELL.left - ax, y = (j + 0.5) / tall - CELL.bottom - ay, at = (bottom + j) * width + left + i;
          const t = Math.min(1, Math.max(0, (x * dx + y * dy) / (dx * dx + dy * dy)));
          data[at] = Math.max(data[at], 255 * (1 - Math.sqrt((x - t * dx) ** 2 + (y - t * dy) ** 2) / REACH));
        }
      }
    }
  });
  sheet = new DataTexture(data, width, ROWS * cellHeight, RedFormat);
  sheet.magFilter = LinearFilter;
  sheet.minFilter = LinearMipmapLinearFilter;
  sheet.generateMipmaps = sheet.needsUpdate = true;
  sheet.unpackAlignment = 1;
  sheet.anisotropy = 4;
  return sheet;
}
