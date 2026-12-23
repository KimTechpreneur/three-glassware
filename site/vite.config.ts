import tailwind from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { measures } from "./plugins/measures.ts";
import { registry } from "./plugins/registry.ts";
import { snippets } from "./plugins/snippets.ts";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  base: "/three-glassware/",
  plugins: [react(), tailwind(), snippets(), measures(), registry(at("../registry/dist/r"))],
  resolve: {
    alias: { "@": at("src"), "three-glassware": at("../src/index.ts") },
    // The kit sits outside this folder and must share our copy.
    dedupe: ["three"],
  },
  server: { host: "127.0.0.1", port: 5217, strictPort: true, fs: { allow: [".."] } },
  preview: { host: "127.0.0.1", port: 5217, strictPort: true },
});
