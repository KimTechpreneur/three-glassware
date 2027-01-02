// Fails when the page has no drawing of the burette while the live one is held back, when sections stay hidden or change the length of the
// page as they come, when a finger on a scale does not scroll the page or does not move the knob, when the ring on the pH curve does not
// stand above the knob of the scale, or when the keys do not move them. Needs a build.
import { setTimeout as wait } from "node:timers/promises";
import { preview } from "vite";
import { openChrome } from "./chrome.mjs";

const WIDTHS = [360, 390, 768, 1280, 1920];
/** Keys, how often to press them, and the mL where the scale has to stand then: its end, its middle and its start. */
const KEYS = [["End", 1, 35], ["PageDown", 35, 17.5], ["Home", 1, 0]];
/** How far apart they may be, in pixels. */
const NEAR = 1;
/** By what share the length of the page may change while its sections come. */
const STEADY = 0.03;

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
/** Opens the page and says whether all sections show in the end. */
const open = async () => {
  await send("Page.navigate", { url: server.resolvedUrls.local[0] });
  for (let i = 0; i < 150; i++) {
    await wait(100);
    if (await run('document.readyState === "complete" && !("brief" in document.documentElement.dataset)')) return true;
  }
  return false;
};
tell(await open(), "with the first picture at hand: all sections show");
await send("Page.removeScriptToEvaluateOnNewDocument", { identifier });

await send("Page.addScriptToEvaluateOnNewDocument", {
  source: `{
    const look = () => {
      if (document.readyState !== "loading") (window.lengths ??= []).push(document.documentElement.scrollHeight);
      requestAnimationFrame(look);
    };
    look();
  }`,
});
for (const width of WIDTHS) {
  await send("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: false });
  await open();
  await wait(1000);
  const [low, high, last] = await run("[Math.min(...lengths), Math.max(...lengths), lengths.at(-1)]");
  tell(high - last < last * STEADY && last - low < last * STEADY, `${width} px wide while it loads: ${low} to ${high} px long, in the end ${last} px`);
}

// A finger on the scale with the volume for all glasses, first up and then to the left.
await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
await send("Emulation.setTouchEmulationEnabled", { enabled: true });
const scale = `document.querySelector('[aria-label="Volume in each glass"]')`;
await run(`${scale}.scrollIntoView({ block: "center", behavior: "instant" })`);
await wait(1500);
const look = () => run(`(() => { const { x, y, width, height } = ${scale}.getBoundingClientRect(); return { top: scrollY, x: x + width / 2, y: y + height / 2, value: Number(${scale}.ariaValueNow) }; })()`);
const swipe = async ({ x, y }, across, down) => {
  for (let i = 0; i <= 10; i++) {
    await send("Input.dispatchTouchEvent", { type: i ? "touchMove" : "touchStart", touchPoints: [{ x: x + (across * i) / 10, y: y + (down * i) / 10 }] });
    await wait(20);
  }
  await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await wait(600);
};
const before = await look();
// Beside the knob, where the value would jump to the finger.
await swipe({ x: before.x - 80, y: before.y }, 3, -150);
const scrolled = await look();
tell(scrolled.top - before.top > 100 && scrolled.value === before.value, `finger up on a scale: the page moves ${Math.round(scrolled.top - before.top)} px, the value goes from ${before.value} to ${scrolled.value}`);
await swipe(scrolled, -80, 3);
const moved = await look();
tell(moved.value < scrolled.value && Math.abs(moved.top - scrolled.top) < 2, `finger to the left on a scale: the page moves ${Math.round(moved.top - scrolled.top)} px, the value goes from ${scrolled.value} to ${moved.value}`);
await send("Emulation.setTouchEmulationEnabled", { enabled: false });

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
