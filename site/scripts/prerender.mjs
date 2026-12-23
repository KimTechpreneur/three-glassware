import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { render } from "../.ssr/entry-server.js";

const shell = await readFile("dist/index.html", "utf8");
for (const { file, head, body } of await render()) {
  const target = join("dist", file);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, shell.replace("<!--head-->", () => head).replace("<!--page-->", () => body));
}
await rm(".ssr", { recursive: true });
