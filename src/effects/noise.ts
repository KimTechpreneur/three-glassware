import { Data3DTexture, LinearFilter, RedFormat, RepeatWrapping } from "three";
import { seeded } from "./effect.ts";

const SIZE = 48;

const ease = (t: number) => t * t * (3 - 2 * t);

/** Smooth noise between random values on a grid that repeats every `cells`. */
function layer(cells: number, random: () => number) {
  const grid = Float32Array.from({ length: cells ** 3 }, random);
  const spots = Array.from({ length: SIZE }, (_, i) => {
    const at = (i * cells) / SIZE, low = Math.floor(at);
    return { low, high: (low + 1) % cells, t: ease(at - low) };
  });
  return (x: number, y: number, z: number) => {
    const a = spots[x], b = spots[y], c = spots[z];
    const row = (j: number, k: number) => grid[a.low + cells * (j + cells * k)] * (1 - a.t) + grid[a.high + cells * (j + cells * k)] * a.t;
    const sheet = (k: number) => row(b.low, k) * (1 - b.t) + row(b.high, k) * b.t;
    return sheet(c.low) * (1 - c.t) + sheet(c.high) * c.t;
  };
}

function make() {
  const random = seeded(7), layers = [6, 12, 24].map((cells) => layer(cells, random)), data = new Uint8Array(SIZE ** 3);
  for (let z = 0, i = 0; z < SIZE; z++) for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++, i++) {
    const [wide, middle, fine] = layers.map((at) => at(x, y, z));
    data[i] = 255 * Math.min(1, Math.max(0, (wide * 0.57 + middle * 0.28 + fine * 0.15 - 0.5) * 1.8 + 0.5));
  }
  const texture = new Data3DTexture(data, SIZE, SIZE, SIZE);
  texture.format = RedFormat;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.wrapS = texture.wrapT = texture.wrapR = RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

let made: Data3DTexture | undefined;

/** Cloudy noise that repeats in every direction. Worked out once, when something needs it. */
export const noise = () => (made ??= make());
