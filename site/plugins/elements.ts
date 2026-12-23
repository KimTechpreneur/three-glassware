import type { Plugin } from "vite";

/** React Three Fiber keeps every class of Three.js, in case a page wants it as an element. This keeps the named ones, so the rest can stay out of the bundle. */
export const elements = (...names: string[]): Plugin => ({
  name: "elements",
  transform: (code, id) => (id.includes("react-three-fiber.esm") ? code.replace("extend(THREE)", `extend({ ${names.map((name) => `${name}: THREE.${name}`).join(", ")} })`) : undefined),
});
