import { Box2, DataTexture, LinearFilter, Matrix4, RGFormat, Vector2, Vector3 } from "three";
import { nearness, REACH, SLANT, WAY, type Cast } from "../cast.ts";
import type { Gear } from "./gear.ts";

const SIZE = 128;
/** Parts higher than this, in metres, throw no shadow. Below it a shadow grows weaker with height, as light from the room fills it in. */
const HIGHEST = 0.16;
/** How many points of the lamp light the bench, and how wide the lamp is against its height. */
const LAMP = 12;
const WIDE = 0.21;

const squares = () => new Float32Array(SIZE * SIZE);
const strength = (height: number) => (1 - Math.min(HIGHEST, Math.max(0, height)) / HIGHEST) ** 2;

/** The shadow of a piece of gear on the bench: red is what it keeps off from the lamp, and green from the room. */
class Shadow {
  readonly map = new DataTexture(new Uint8Array(SIZE * SIZE * 2), SIZE, SIZE, RGFormat);
  /** The part of the bench that the map covers, in the gear's own space. */
  readonly area = new Box2();
  /** Triangles in the lower part of the gear, as x, y and z of each corner. */
  private readonly faces: number[] = [];
  /** Squares for each metre. */
  private readonly scale: Vector2;

  constructor(gear: Gear) {
    const { faces, area, map } = this, at = new Vector3(), face = new Array<number>(9);
    gear.updateWorldMatrix(true, true);
    const home = gear.matrixWorld.clone().invert();
    for (const { geometry: { index, attributes: { position } }, matrixWorld } of gear.meshes) {
      const place = home.clone().multiply(matrixWorld);
      for (let i = 0; i < (index ?? position).count; i += 3) {
        for (let j = 0; j < 3; j++) at.fromBufferAttribute(position, index ? index.getX(i + j) : i + j).applyMatrix4(place).toArray(face, j * 3);
        if (Math.min(face[1], face[4], face[7]) < HIGHEST) faces.push(...face);
      }
    }
    for (let i = 0; i < faces.length; i += 3) area.expandByPoint(new Vector2(faces[i], faces[i + 2]));
    area.expandByScalar(HIGHEST * SLANT * (1 + WIDE / 2));
    this.scale = area.getSize(new Vector2()).set(SIZE / (area.max.x - area.min.x), SIZE / (area.max.y - area.min.y));
    map.magFilter = map.minFilter = LinearFilter;
    this.shut();
  }

  /** Lights it from a soft lamp whose light travels this way along the bench for each step down. */
  light(x: number, z: number) {
    const dark = squares(), low = squares();
    for (let i = 0; i < LAMP; i++) {
      const along = 1 + WIDE * ((i + 0.5) / LAMP - 0.5), aside = WIDE * (((i * 0.618034) % 1) - 0.5);
      low.fill(HIGHEST);
      this.pass(x * along - z * aside, z * along + x * aside, (square, height) => { if (height < low[square]) low[square] = height; });
      for (let square = 0; square < low.length; square++) dark[square] += strength(low[square]) / LAMP;
    }
    this.keep(this.soften(dark, 0.004), 0);
  }

  /** Shuts out light from the room: close by where something stands low, and further away where it is tall as well. */
  private shut() {
    const low = squares().fill(HIGHEST), tall = squares();
    this.pass(0, 0, (square, height) => {
      if (height < low[square]) low[square] = height;
      tall[square] = Math.max(tall[square], Math.min(1, height / 0.08));
    });
    const near = this.soften(low.map(strength), 0.007), far = this.soften(tall.map((share, square) => share * strength(low[square])), 0.03);
    this.keep(near.map((share, square) => 1 - (1 - 0.6 * share) * (1 - 0.6 * far[square])), 1);
  }

  private keep(shares: Float32Array, channel: number) {
    const data = this.map.image.data as Uint8Array;
    shares.forEach((share, square) => { data[square * 2 + channel] = 255 * share; });
    this.map.needsUpdate = true;
  }

  /** Visits every square that the triangles pass over, with their height there, when each metre up moves them by x and z. */
  private pass(x: number, z: number, visit: (square: number, height: number) => void) {
    const { faces, area: { min }, scale } = this;
    let from = 0, to = 0;
    // Keeps the columns where `start + column * step` is not negative.
    const narrow = (start: number, step: number) => {
      if (step > 0) from = Math.max(from, Math.ceil(-start / step - 1e-6));
      else if (step < 0) to = Math.min(to, Math.floor(-start / step + 1e-6));
      else if (start < 0) to = -1;
    };
    const column = (i: number) => (faces[i] + faces[i + 1] * x - min.x) * scale.x - 0.5, row = (i: number) => (faces[i + 2] + faces[i + 1] * z - min.y) * scale.y - 0.5;
    for (let i = 0; i < faces.length; i += 9) {
      const z0 = row(i), z1 = row(i + 3) - z0, z2 = row(i + 6) - z0;
      const first = Math.max(0, Math.ceil(z0 + Math.min(0, z1, z2))), last = Math.min(SIZE - 1, Math.floor(z0 + Math.max(0, z1, z2)));
      // Most triangles are so small that they lie between two lines.
      if (first > last) continue;
      const x0 = column(i), x1 = column(i + 3) - x0, x2 = column(i + 6) - x0, turn = x1 * z2 - x2 * z1;
      if (Math.abs(turn) < 1e-9) continue;
      const y = faces[i + 1], y1 = faces[i + 4] - y, y2 = faces[i + 7] - y, u = z2 / turn, v = -z1 / turn;
      for (let line = first; line <= last; line++) {
        // Shares of the second and third corner where this line begins.
        const u0 = -(x2 * (line - z0)) / turn - u * x0, v0 = (x1 * (line - z0)) / turn - v * x0;
        from = 0;
        to = SIZE - 1;
        narrow(u0, u);
        narrow(v0, v);
        narrow(1 - u0 - v0, -u - v);
        for (let at = from; at <= to; at++) visit(line * SIZE + at, y + (u0 + at * u) * y1 + (v0 + at * v) * y2);
      }
    }
  }

  /** Spreads each square over its neighbours, up to twice this far in metres. */
  private soften(shares: Float32Array, reach: number) {
    const along = (step: number, line: number, size: number) => {
      const from = shares, inside = (start: number, i: number) => (i >= 0 && i < SIZE ? from[start + i * step] : 0);
      shares = squares();
      for (let start = 0; start < SIZE * line; start += line) {
        let sum = 0;
        for (let i = 0; i < size; i++) sum += inside(start, i);
        for (let i = 0; i < SIZE; i++) {
          sum += inside(start, i + size) - inside(start, i - size - 1);
          shares[start + i * step] = sum / (2 * size + 1);
        }
      }
    };
    const across = Math.max(1, Math.round(reach * this.scale.x)), down = Math.max(1, Math.round(reach * this.scale.y));
    for (let twice = 0; twice < 2; twice++) {
      along(1, SIZE, across);
      along(SIZE, 1, down);
    }
    return shares;
  }
}

/** A shade in the shape of the parts near the bench. */
export function castOfGear(gear: Gear): Cast {
  const shadow = new Shadow(gear), { min, max } = shadow.area, local = new Matrix4(), uniforms = { uLight: { value: shadow.map }, uNear: { value: 1 }, uEdge: { value: new Matrix4().makeScale(0, 0, 0) } };
  let lit = Infinity;
  return {
    uniforms,
    code: `
      vec2 blocked = texture2D(uLight, vAt / ${(2 * REACH).toFixed(1)} + 0.5).rg;
      vec3 shade = vec3((1.0 - 0.62 * uNear * blocked.r) * (1.0 - uNear * blocked.g));`,
    place(world, bench) {
      const { elements: from } = gear.matrixWorld, unit = Math.hypot(from[4], from[5], from[6]), turn = Math.atan2(-from[2], from[0]);
      if (Math.abs(turn - lit) > 0.01) {
        const [x, z] = WAY, cos = Math.cos(turn) * SLANT, sin = Math.sin(turn) * SLANT;
        shadow.light(x * cos - z * sin, x * sin + z * cos);
        lit = turn;
      }
      local.makeScale((max.x - min.x) / (2 * REACH), 1, (max.y - min.y) / (2 * REACH)).setPosition((min.x + max.x) / 2, 0, (min.y + max.y) / 2);
      world.makeRotationY(turn).scale(new Vector3(unit, 1, unit)).setPosition(from[12], bench, from[14]).multiply(local);
      uniforms.uNear.value = nearness((from[13] - bench) / unit);
    },
  };
}
