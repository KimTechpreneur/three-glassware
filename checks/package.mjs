// Checks what would be published. Run `npm run build` first.
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { build } from "vite";

/** Largest size of each entry, minified and gzipped, in kB. A new entry needs a line here. */
const BUDGETS = { ".": 45, "./react": 45 };
const FORBIDDEN = /\beval\s*\(|new Function\b|\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts|\bimport\s*\(|Loader\b|https?:\/\//;

const root = new URL("../", import.meta.url);
const manifest = JSON.parse(readFileSync(new URL("package.json", root), "utf8"));
const problems = [];

if (Object.keys(manifest.dependencies ?? {}).length) problems.push("the package must not have runtime dependencies");
for (const script of ["preinstall", "install", "postinstall", "prepare"])
  if (manifest.scripts[script]) problems.push(`install script "${script}" must go`);

const [packed] = JSON.parse(execSync("npm pack --dry-run --json --ignore-scripts", { cwd: fileURLToPath(root), encoding: "utf8" }));
for (const { path } of packed.files)
  if (!/^(dist\/.*\.(js|d\.ts)|LICENSE|README\.md|package\.json)$/.test(path)) problems.push(`unexpected file in the package: ${path}`);

const exported = typeof manifest.exports === "string" ? { ".": manifest.exports } : manifest.exports;
const sizes = [];
for (const [entry, target] of Object.entries(exported)) {
  const file = typeof target === "string" ? target : (target.import ?? target.default);
  if (!file.endsWith(".js")) continue;
  const { output } = await build({
    configFile: false, logLevel: "silent",
    build: {
      write: false, minify: true, modulePreload: false,
      rollupOptions: { input: fileURLToPath(new URL(file, root)), external: /^(three|react|@react-three\/fiber)(\/|$)/, preserveEntrySignatures: "strict" },
    },
  });
  const code = output.map((part) => part.code ?? "").join("");
  const size = gzipSync(code, { level: 9 }).length / 1000, budget = BUDGETS[entry];
  sizes.push({ entry, "gzip kB": size.toFixed(2), "budget kB": budget });
  if (!budget) problems.push(`${entry}: no size budget`);
  else if (size > budget) problems.push(`${entry}: ${size.toFixed(2)} kB is over its budget of ${budget} kB`);
  const found = code.match(FORBIDDEN);
  if (found) problems.push(`${entry}: the code contains "${found[0]}"`);
  const imports = output.flatMap((part) => part.imports ?? []);
  if (entry === "." && imports.some((name) => !/^three(\/|$)/.test(name))) problems.push(`the core entry imports ${imports}`);
  // Node has no DOM, so this is what a server does when it renders a page.
  await import(new URL(file, root)).catch((error) => problems.push(`${entry}: cannot be imported on a server: ${error.message}`));
}

console.table(sizes);
if (problems.length) console.error(problems.join("\n"));
process.exitCode = problems.length ? 1 : 0;
