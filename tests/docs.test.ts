import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { test } from "node:test";

/** The samples of a page in one language, in order. */
const samples = (page: string, language: string) =>
  [...readFileSync(page, "utf8").matchAll(new RegExp(`^\`\`\`${language}\r?\n(.*?)^\`\`\``, "gms"))].map(([, code]) => code);

/** What a reader has after each sample, when each goes below the last one. */
const pasted = (name: string, page: string[]) => page.map((_, last) => [`${last + 1}-${name}.ts`, page.slice(0, last + 1).join("\n")]);

const [scene, first] = samples("docs/getting-started.md", "ts"), [room, ...apps] = samples("docs/react.md", "tsx");
const files = [
  ["scene.ts", scene],
  ["getting-started.ts", first],
  ...pasted("readme", samples("README.md", "ts")),
  // This sample is a new file in src, so its neighbours are there.
  ...pasted("contributing", samples("CONTRIBUTING.md", "ts").map((code) => code.replaceAll('from "./', 'from "../src/'))),
  ...readdirSync("docs").filter((name) => name.endsWith(".md") && name !== "getting-started.md")
    .flatMap((name) => pasted(name, samples(join("docs", name), "ts"))),
  ["Room.tsx", room],
  ...apps.map((app, i) => [`App${i + 1}.tsx`, app]),
];

// Nothing is given to a sample but the empty scene or room of its guide. So this fails where a reader would.
test("every sample in the docs can be pasted as its guide says", () => {
  const folder = mkdtempSync("docs-samples-");
  try {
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
    for (const [name, code] of files) writeFileSync(join(folder, name), code);
    const tsc = createRequire(import.meta.url).resolve("typescript/package.json").replace("package.json", "bin/tsc");
    const { status, stdout } = spawnSync(process.execPath, [tsc, "-p", folder], { encoding: "utf8" });
    assert.equal(status, 0, stdout);
  } finally {
    rmSync(folder, { recursive: true });
  }
});
