// Writes the studio light of the kit down as `public/studio.bin`, so that no visitor has to wait while it is worked out. Run it again when `src/studio.ts` changes.
import { writeFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { createServer } from "vite";
import { openChrome } from "./chrome.mjs";

const server = await (await createServer()).listen(), { send, run, close } = await openChrome();
await send("Page.navigate", { url: `${server.resolvedUrls.local[0]}404.html` });
await new Promise((done) => setTimeout(done, 3000));

const text = await run(`(async () => {
  const at = "/three-glassware/", { WebGLRenderer, WebGLRenderTarget, FloatType, ShaderMaterial, Mesh, PlaneGeometry, Camera } = await import(at + "@id/three");
  const { studio } = await import(at + "@id/three-glassware"), { SIZES, LEAST, MOST } = await import(at + "src/stage/studio.ts");
  const renderer = new WebGLRenderer(), light = studio(renderer), bytes = [];
  // The six sides in the order and with the directions of a cube from a file, which three.js mirrors from left to right.
  const sides = ["-1.0, -v, -u", "1.0, -v, u", "-u, 1.0, v", "-u, -1.0, -v", "-u, -v, 1.0", "u, -v, -1.0"];
  for (const side of sides) for (const [level, size] of SIZES.entries()) {
    const target = new WebGLRenderTarget(size, size, { type: FloatType }), texels = new Float32Array(size * size * 4);
    const quad = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
      uniforms: { light: { value: light } }, toneMapped: false,
      vertexShader: "varying vec2 at; void main() { at = uv * 2.0 - 1.0; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: "uniform samplerCube light; varying vec2 at; void main() { float u = at.x, v = at.y; gl_FragColor = textureLod(light, vec3(" + side + "), " + level + ".0); }",
    }));
    renderer.setRenderTarget(target);
    renderer.render(quad, new Camera());
    renderer.readRenderTargetPixels(target, 0, 0, size, size, texels);
    const tones = Array.from({ length: size * size }, (_, i) => Math.round((255 * Math.log(Math.min(MOST, Math.max(LEAST, texels[i * 4])) / LEAST)) / Math.log(MOST / LEAST)));
    // The difference to the row before packs into half the room.
    bytes.push(...tones.map((tone, i) => (tone - (tones[i - size] ?? 0)) & 255));
  }
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text);
})()`);
await writeFile("public/studio.bin", gzipSync(Buffer.from(text, "base64"), { level: 9 }));
close();
await server.close();
