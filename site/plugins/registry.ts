import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Plugin } from "vite";

interface File { path: string; type: string }
interface Item { name: string; files: File[] }

/** Serves the scenes in `folder` as the `/r/<name>.json` files that the shadcn command line reads. */
export function registry(folder: string): Plugin {
  const list = join(folder, "registry.json");
  let base = "/";

  async function files() {
    if (!existsSync(list)) return new Map<string, string>();
    const { items, ...about } = JSON.parse(await readFile(list, "utf8")) as { items: Item[] };
    const withCode = async (item: Item) => ({
      $schema: "https://ui.shadcn.com/schema/registry-item.json",
      ...item,
      files: await Promise.all(item.files.map(async (file) => ({ ...file, content: await readFile(join(folder, file.path), "utf8") }))),
    });
    const entries = await Promise.all(items.map(async (item) => [`r/${item.name}.json`, JSON.stringify(await withCode(item))] as const));
    return new Map([["r/registry.json", JSON.stringify({ ...about, items })], ...entries]);
  }

  return {
    name: "registry",
    configResolved(config) { base = config.base; },
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const body = request.url?.startsWith(`${base}r/`) && (await files()).get(request.url.slice(base.length));
        if (!body) return next();
        response.setHeader("Content-Type", "application/json");
        response.end(body);
      });
    },
    async generateBundle() {
      if (this.environment.name !== "client") return;
      for (const [fileName, source] of await files()) this.emitFile({ type: "asset", fileName, source });
    },
  };
}
