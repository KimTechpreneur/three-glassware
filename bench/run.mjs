// Prints what 1, 10 and 50 vessels cost, on this computer and with its processor slowed like a cheap phone.
import { cpus } from "node:os";
import { open } from "../tests/visual/chrome.mjs";

const SLOWDOWN = 6;

const page = await open("bench/index.html", ["--enable-gpu", "--window-size=1280,720"]);
try {
  const rows = [];
  for (const vessels of [1, 10, 50]) for (const pouring of [false, true]) {
    await page.run(`setUp(${vessels}, ${pouring})`);
    await page.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    const fast = await page.run("time(60)");
    const { draws, triangles, textures } = await page.run("count()");
    await page.send("Emulation.setCPUThrottlingRate", { rate: SLOWDOWN });
    const slow = await page.run("time(60)");
    rows.push({
      vessels, state: pouring ? "pouring" : "calm", "script ms": fast.script.toFixed(2), "frame ms": fast.whole.toFixed(2),
      [`script ms /${SLOWDOWN}`]: slow.script.toFixed(2), [`frame ms /${SLOWDOWN}`]: slow.whole.toFixed(2),
      "draw calls": draws, triangles, "texture MB": textures.toFixed(1),
    });
  }
  console.log(`${cpus()[0].model.trim()}, ${await page.run("chip")}, 1280 x 720, medians`);
  console.table(rows);
  console.log(page.errors.join("\n"));
} finally {
  await page.close();
}
process.exitCode = page.errors.length ? 1 : 0;
