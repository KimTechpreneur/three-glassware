// Fails when the page has no drawing of the burette while the live one is held back, when sections stay hidden, when the ring on the
// pH curve does not stand above the knob of the scale, or when the keys do not move them. Needs a build.
import { setTimeout as wait } from "node:timers/promises";
import { preview } from "vite";
import { openChrome } from "./chrome.mjs";

const WIDTHS = [360, 390, 768, 1280, 1920];
/** Keys, how often to press them, and the mL where the scale has to stand then: its end, its middle and its start. */
const KEYS = [["End", 1, 35], ["PageDown", 35, 17.5], ["Home", 1, 0]];
/** How far apart they may be, in pixels. */
const NEAR = 1;

const server = await preview({ preview: { port: 0, strictPort: false } }), { send, run, close } = await openChrome();
let wrong = 0;
const tell = (fine, words) => {
  if (!fine) wrong++;
  console.log(`${fine ? "ok   " : "WRONG"} ${words}`);
};

// The file of the live burette never arrives, as on a slow line.
await send("Fetch.enable", { patterns: [{ urlPattern: "*/rail-*.js" }] });
for (const width of WIDTHS) {
  await send("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url: server.resolvedUrls.local[0] });
  let tall = 0;
  for (let i = 0; i < 150 && !tall; i++) {
    await wait(100);
    tall = await run('document.querySelector("#tube ~ g")?.getBoundingClientRect().height');
  }
  tell(tall > 900, `${width} px wide without live glass: the drawing of the burette is ${Math.round(tall)} px tall`);
}
await send("Fetch.disable");

// The first picture is at hand before the browser has read the sections, as on a second visit.
await send("Page.enable");
const { identifier } = await send("Page.addScriptToEvaluateOnNewDocument", {
  source: `new MutationObserver((_, watcher) => {
    if (!("brief" in document.documentElement.dataset)) return;
    watcher.disconnect();
    const picture = document.head.appendChild(new Image());
    picture.dispatchEvent(new Event("load"));
    picture.remove();
  }).observe(document, { attributes: true, childList: true, subtree: true });`,
});
await send("Page.navigate", { url: server.resolvedUrls.local[0] });
let hidden = true;
for (let i = 0; i < 100 && hidden; i++) {
  await wait(100);
  hidden = await run('document.readyState !== "complete" || "brief" in document.documentElement.dataset');
}
tell(!hidden, "with the first picture at hand: all sections show");
await send("Page.removeScriptToEvaluateOnNewDocument", { identifier });

for (const width of WIDTHS) {
  await send("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url: `${server.resolvedUrls.local[0]}#titration` });
  const ready = 'document.readyState === "complete" && !!document.querySelector("[data-ring]")?.getBoundingClientRect().width && Object.keys(document.querySelector("#titration [role=slider]")).length > 0';
  for (let i = 0; i < 150 && !(await run(ready)); i++) await wait(100);
  await run('document.querySelector("#titration [role=slider]").focus({ preventScroll: true })');
  for (const [key, times, goal] of KEYS) {
    for (let i = 0; i < times; i++) {
      for (const type of ["keyDown", "keyUp"]) await send("Input.dispatchKeyEvent", { type, key });
      await wait(40);
    }
    await wait(400);
    const [ring, knob, value] = await run(`(() => {
      const slider = document.querySelector("#titration [role=slider]");
      const middles = [document.querySelector("[data-ring]"), slider].map((one) => one.getBoundingClientRect()).map(({ left, width }) => left + width / 2);
      return [...middles, slider.getAttribute("aria-valuenow")];
    })()`);
    const fine = Math.abs(ring - knob) <= NEAR && Math.abs(value - goal) < 0.01;
    tell(fine, `${width} px wide at ${Number(value).toFixed(2)} mL of ${goal}: ring ${ring.toFixed(1)}, knob ${knob.toFixed(1)}`);
  }
}
close();
await server.close();
process.exitCode = wrong ? 1 : 0;
