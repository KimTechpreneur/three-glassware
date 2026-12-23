import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, join } from "node:path";
import { test } from "node:test";

/** Names that a sample may use without making them, as its page says. */
const GIVEN = `
declare const scene: import("three").Scene;
declare const camera: import("three").PerspectiveCamera;
declare const renderer: import("three").WebGLRenderer;
declare const seconds: number;
`;

const pages = ["README.md", "CONTRIBUTING.md", ...readdirSync("docs").filter((name) => name.endsWith(".md")).map((name) => join("docs", name))];

// The samples of a page are read as one program, from top to bottom. One that says "./" stands for a file in src.
test("every sample in the docs compiles against the kit", () => {
  const folder = mkdtempSync("docs-samples-");
  try {
    writeFileSync(join(folder, "given.d.ts"), GIVEN);
    writeFileSync(join(folder, "tsconfig.json"), JSON.stringify({
      extends: "../tsconfig.json",
      compilerOptions: {
        jsx: "react-jsx",
        noUnusedLocals: false,
        paths: { "three-glassware": ["../src/index.ts"], "three-glassware/*": ["../src/*/index.ts"] },
      },
      include: ["."],
    }));
    for (const page of pages)
      for (const language of ["ts", "tsx"]) {
        const samples = [...readFileSync(page, "utf8").matchAll(new RegExp(`^\`\`\`${language}\r?\n(.*?)^\`\`\``, "gms"))].map(([, code]) => code.replaceAll('from "./', 'from "../src/'));
        writeFileSync(join(folder, `${basename(page, ".md")}-${language}.${language}`), [...samples, "export {};"].join("\n"));
      }
    const tsc = createRequire(import.meta.url).resolve("typescript/package.json").replace("package.json", "bin/tsc");
    const { status, stdout } = spawnSync(process.execPath, [tsc, "-p", folder], { encoding: "utf8" });
    assert.equal(status, 0, stdout);
  } finally {
    rmSync(folder, { recursive: true });
  }
});
