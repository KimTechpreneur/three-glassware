import { CompressedCubeTexture, DataUtils, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, type CompressedPixelFormat, type Texture } from "three";
import { to } from "@/lib/base.ts";

/** Widths of the faces of the cube, from a mirror to the roughest surface. */
export const SIZES = [256, 128, 64, 32, 16, 8];
/** A byte stands for a brightness between these two, in steps of the same share. */
export const LEAST = 0.04;
export const MOST = 16;

/** The light of the kit's `studio`, written down by `scripts/light.mjs`. Working it out here would hold up the page of a new visitor for up to a second. */
export async function studio(): Promise<Texture> {
  const { body } = await fetch(to("studio.bin")), bytes = new Uint8Array(await new Response(body!.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  const tones = Uint16Array.from({ length: 256 }, (_, byte) => DataUtils.toHalfFloat(LEAST * (MOST / LEAST) ** (byte / 255))), full = DataUtils.toHalfFloat(1);
  let at = 0;
  const read = (width: number) => {
    const data = new Uint16Array(width * width * 4);
    for (let i = 0; i < data.length; i += 4, at++) {
      // Each row holds the difference to the one before it.
      if (i >= width * 4) bytes[at] += bytes[at - width];
      data[i] = data[i + 1] = data[i + 2] = tones[bytes[at]];
      data[i + 3] = full;
    }
    return { data, width, height: width };
  };
  const faces = Array.from({ length: 6 }, () => ({ width: SIZES[0], height: SIZES[0], mipmaps: SIZES.map(read) }));
  // Plain numbers, but three.js takes all sizes of a cube from a file when it is a compressed one.
  const cube = new CompressedCubeTexture(faces as never, RGBAFormat as unknown as CompressedPixelFormat, HalfFloatType);
  return Object.assign(cube, { mipmaps: faces[0].mipmaps, isPMREMTexture: true, magFilter: LinearFilter, minFilter: LinearMipmapLinearFilter, needsUpdate: true });
}
