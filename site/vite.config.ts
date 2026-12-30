import tailwind from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { elements } from "./plugins/elements.ts";
import { measures } from "./plugins/measures.ts";
import { registry } from "./plugins/registry.ts";
import { snippets } from "./plugins/snippets.ts";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  base: "/three-glassware/",
  plugins: [react(), tailwind(), snippets(), measures(), registry(at("../registry/dist/r")), elements(at("../registry"), at("../src/react"))],
  resolve: {
    alias: { "@": at("src"), "three-glassware/react": at("../src/react/index.ts"), "three-glassware": at("../src/index.ts") },
    // The kit and its scenes sit outside this folder and must share our copies.
    dedupe: ["three", "react", "react-dom", "@react-three/fiber"],
  },
  // Older targets would settle `light-dark()` once for the whole page, and parts of it have a theme of their own.
  build: { cssTarget: ["chrome123", "firefox120", "safari17.5"], manifest: true },
  server: { host: "127.0.0.1", port: 5217, strictPort: true, fs: { allow: [".."] } },
  preview: { host: "127.0.0.1", port: 5217, strictPort: true },
});
