// Takes comments out of the shaders in `dist`. They are inside strings, which no minifier looks into.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const dist = new URL("../dist/", import.meta.url);
for (const name of readdirSync(dist, { recursive: true })) {
  if (!name.endsWith(".js")) continue;
  const file = new URL(name.replaceAll("\\", "/"), dist);
  writeFileSync(file, readFileSync(file, "utf8").replace(/^[ \t]*\/\/.*\r?\n/gm, ""));
}
