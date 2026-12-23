import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import type { Plugin } from "vite";

const capital = (tag: string) => tag[0].toUpperCase() + tag.slice(1);

/** React Three Fiber keeps every class of Three.js, in case a page wants it as an element. This keeps the ones that the files in `folders` use, so the rest can stay out of the bundle. */
export function elements(...folders: string[]): Plugin {
  const files = folders.flatMap((folder) => readdirSync(folder).filter((name) => /\.tsx?$/.test(name)).map((name) => readFileSync(join(folder, name), "utf8")));
  const tags = files.flatMap((code) => [...code.matchAll(/(?:<|createElement\(")([a-z]\w*)/g)].map(([, tag]) => capital(tag)));
  const names = [...new Set(tags)].filter((name) => name in THREE);
  return {
    name: "elements",
    transform: (code, id) => (id.includes("react-three-fiber.esm") ? code.replace("extend(THREE)", `extend({ ${names.map((name) => `${name}: THREE.${name}`).join(", ")} })`) : undefined),
  };
}
