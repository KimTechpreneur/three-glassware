import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { render } from "../.ssr/entry-server.js";

const shell = await readFile("dist/index.html", "utf8"), manifest = JSON.parse(await readFile("dist/.vite/manifest.json", "utf8"));
/** A file of the source and all that it imports, by their names in the build. */
const withImports = (name) => [manifest[name].file, ...(manifest[name].imports ?? []).flatMap(withImports)];

for (const { file, head, soon, body } of await render()) {
  const target = join("dist", file), files = [...new Set(soon.flatMap(withImports))].filter((name) => !shell.includes(name));
  const links = files.map((name) => `\n    <link rel="modulepreload" fetchpriority="low" href="/three-glassware/${name}">`).join("");
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, shell.replace("<!--head-->", () => head + links).replace("<!--page-->", () => body));
}
await Promise.all([".ssr", "dist/.vite"].map((folder) => rm(folder, { recursive: true })));
