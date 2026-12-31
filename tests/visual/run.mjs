// Takes a picture of every case and compares it with the stored one. `--update` stores the new ones.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { open } from "./chrome.mjs";

/** Share of pixels that may change before a picture fails. */
const ALLOWED = 0.002;
/** How many mL off one may read a burette by its picture, on a white page and on a dark one. */
const READABLE = 0.05, GROUNDS = ["white", "#1b2230"];

const { values: { update }, positionals: [only = ""] } = parseArgs({ options: { update: { type: "boolean" } }, allowPositionals: true });
const stored = new URL("pictures/", import.meta.url), failed = new URL("failed/", import.meta.url);
const read = (url) => `data:image/png;base64,${readFileSync(url, "base64")}`;
const write = (url, data) => writeFileSync(url, Buffer.from(data.split(",")[1], "base64"));

rmSync(failed, { recursive: true, force: true });
mkdirSync(stored, { recursive: true });
// Software rendering gives the same pixels on every machine. Effects run slower where a system asks for less motion, so that is set too.
const page = await open("tests/visual/index.html", [
  "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--force-device-scale-factor=1", "--force-prefers-no-reduced-motion",
]);
const problems = [];
try {
  const names = await page.run("names");
  for (const name of names.filter((name) => name.includes(only))) {
    const file = new URL(`${name}.png`, stored), drawn = await page.run(`shoot(${JSON.stringify(name)})`);
    if (update) write(file, drawn);
    else if (!existsSync(file)) problems.push(`${name}: no stored picture`);
    else {
      const { share, marked } = await page.run(`compare(${JSON.stringify(read(file))}, ${JSON.stringify(drawn)})`);
      if (share <= ALLOWED) continue;
      problems.push(`${name}: ${(share * 100).toFixed(2)}% of pixels changed`);
      mkdirSync(failed, { recursive: true });
      write(new URL(`${name}.png`, failed), drawn);
      write(new URL(`${name}-changed.png`, failed), marked);
    }
  }
  for (const file of readdirSync(stored)) if (!names.includes(file.replace(".png", ""))) {
    if (update) rmSync(new URL(file, stored));
    else problems.push(`${file}: stored picture with no case`);
  }
  for (const ground of GROUNDS) {
    const off = await page.run(`misread(${JSON.stringify(ground)})`);
    if (Math.abs(off) > READABLE) problems.push(`water in a burette on ${ground} reads ${off.toFixed(3)} mL too high`);
  }
  problems.push(...page.errors);
  console.log(problems.length ? problems.join("\n") : `${update ? "Stored" : "Matched"} pictures in tests/visual/pictures`);
} finally {
  await page.close();
}
process.exitCode = problems.length ? 1 : 0;
