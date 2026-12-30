import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Plugin } from "vite";

/** Serves the ready scenes at `/r/<name>.json`, where the shadcn command line looks for them. `npm run build:registry` in the kit writes them to `folder`. */
export function registry(folder: string): Plugin {
  return {
    name: "registry",
    configureServer({ middlewares, config }) {
      middlewares.use(`${config.base}r`, async (request, response, next) => {
        const file = join(folder, new URL(request.url!, "http://site").pathname);
        if (!existsSync(file)) return next();
        response.setHeader("Content-Type", "application/json").end(await readFile(file));
      });
    },
    async generateBundle() {
      if (!existsSync(folder)) return this.warn(`No scenes in ${folder}. Run "npm run build:registry" first.`);
      for (const name of await readdir(folder)) this.emitFile({ type: "asset", fileName: `r/${name}`, source: await readFile(join(folder, name)) });
    },
  };
}
