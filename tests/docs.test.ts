import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { test } from "node:test";

/** The samples of a page in one language, in order. */
const samples = (page: string, language: string) =>
  [...readFileSync(page, "utf8").matchAll(new RegExp(`^\`\`\`${language}\r?\n(.*?)^\`\`\``, "gms"))].map(([, code]) => code);

const [scene, first] = samples("docs/getting-started.md", "ts");
const programs: Record<string, string[]> = {
  "getting-started.ts": [first],
  "readme.ts": samples("README.md", "ts"),
  // Its sample is a new file in src, so its neighbours are there.
  "contributing.ts": samples("CONTRIBUTING.md", "ts").map((code) => code.replaceAll('from "./', 'from "../src/')),
};
for (const name of readdirSync("docs"))
  if (name.endsWith(".md") && name !== "getting-started.md")
    for (const language of ["ts", "tsx"]) programs[name.replace("md", language)] = samples(join("docs", name), language);

// Nothing is given to a sample but the empty scene of Getting started. So this fails where a reader would.
test("samples can be pasted one below the other, up to any of them", () => {
  const folder = mkdtempSync("docs-samples-");
  try {
    writeFileSync(join(folder, "scene.ts"), scene);
    writeFileSync(join(folder, "tsconfig.json"), JSON.stringify({
      extends: "../tsconfig.json",
      compilerOptions: {
        jsx: "react-jsx",
        // What the starter projects of Vite allow.
        lib: ["ES2023", "DOM"],
        types: [],
        moduleDetection: "force",
        noUnusedLocals: false,
        paths: { "three-glassware": ["../src/index.ts"], "three-glassware/*": ["../src/*/index.ts"] },
      },
      include: ["."],
    }));
    for (const [name, page] of Object.entries(programs))
      page.forEach((_, last) => writeFileSync(join(folder, `${last + 1}-${name}`), page.slice(0, last + 1).join("\n")));
    const tsc = createRequire(import.meta.url).resolve("typescript/package.json").replace("package.json", "bin/tsc");
    const { status, stdout } = spawnSync(process.execPath, [tsc, "-p", folder], { encoding: "utf8" });
    assert.equal(status, 0, stdout);
  } finally {
    rmSync(folder, { recursive: true });
  }
});
