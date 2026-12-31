// Takes the pictures that stand in for the glass before it plays and in browsers without WebGL, and the card for shared links.
// Needs `npm run dev` in another window. `npm run stills -- beaker` takes those with that word in their name.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { openChrome } from "./chrome.mjs";

const SITE = "http://127.0.0.1:5217/three-glassware/";
const named = async (file, key) => [...(await readFile(`src/content/${file}.ts`, "utf8")).matchAll(new RegExp(`${key}: "([^"]+)"`, "g"))].map(([, name]) => name);
const PAGES = [
  "", "kit/", "items/",
  ...[...await named("items", "slug"), ...await named("extras", "slug")].map((slug) => `items/${slug}/`),
  ...(await named("scenes", "name")).map((name) => `scenes/${name}/`),
];
/** Sizes in pixels, and how sharp. A scene with controls keeps the height of its glass, and one without has the shape of what its camera must show. */
const SIZES = { pairs: [2560, 640], titration: [960, 384, 1.5], "boiling-flask": [960, 384, 1.5], "pouring-beaker": [470, 640], "glassware-shelf": [1396, 640] };
/** The first screen: a phone with sharp pixels, and a window with words beside the glass. Both are wider than most screens, which cut the rest off. */
const FIRST = { first: [480, 950, 1.5], "first-wide": [2100, 900, 1] };
const wanted = process.argv[2] ?? "";
const { send, run, close } = await openChrome();

/** Shows one view alone, in the corner of the window. Where the page has it in both themes, it takes the one that was asked for. */
const alone = (name, theme, width, height) => `(async () => {
  const view = [...document.querySelectorAll('[data-still="${name}"]')].find((one) => getComputedStyle(one).colorScheme === "${theme}");
  view.closest("[data-crop]")?.removeAttribute("data-crop");
  document.querySelector("[data-alone]")?.removeAttribute("data-alone");
  document.head.querySelector("#alone")?.remove();
  // An item on a shelf plays once somebody has looked at it.
  view.focus();
  await new Promise(requestAnimationFrame);
  view.blur();
  view.dataset.alone = "";
  document.head.insertAdjacentHTML("beforeend", \`<style id="alone">
    body *, ::before, ::after { visibility: hidden } canvas { visibility: visible }
    :is([data-still], div.fixed):not([data-alone]) { display: none }
    [data-alone] { position: fixed !important; inset: 0 auto auto 0 !important; width: ${width}px !important; height: ${height}px !important; margin: 0 !important }
  </style>\`);
  scrollTo(0, 0);
  dispatchEvent(new Event("scroll"));
  await new Promise((done) => setTimeout(done, 700));
  for (let i = 0; i < 100 && !("live" in view.dataset); i++) await new Promise((done) => setTimeout(done, 100));
  // The liquid has to come to rest.
  await new Promise((done) => setTimeout(done, 2000));
  return "live" in view.dataset;
})()`;

await mkdir("public/stills", { recursive: true });
await send("Emulation.setFocusEmulationEnabled", { enabled: true });
// Without it no script runs before those of the page.
await send("Page.enable");
const done = new Set();
for (const theme of ["dark", "light"]) {
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: theme }, { name: "prefers-reduced-motion", value: "reduce" }] });
  for (const page of PAGES) {
    await send("Page.navigate", { url: SITE + page });
    for (let i = 0; i < 100 && !(await run('document.readyState === "complete" && !!document.querySelector("[data-still]")')); i++) await wait(100);
    for (const name of await run("[...new Set([...document.querySelectorAll('[data-still]')].map((view) => view.dataset.still))]")) {
      const file = `${name}-${theme}.webp`;
      if (done.has(file) || !file.includes(wanted)) continue;
      done.add(file);
      const [width, height, deviceScaleFactor = 1] = name.endsWith("-tall") ? [1200, 1000] : SIZES[name] ?? [1536, 640];
      await send("Emulation.setDeviceMetricsOverride", { width: 2560, height: 1000, deviceScaleFactor, mobile: false });
      if (!(await run(alone(name, theme, width, height)))) throw new Error(`${file} did not play`);
      const { data } = await send("Page.captureScreenshot", { format: "webp", quality: 82, clip: { x: 0, y: 0, width, height, scale: 1 } });
      await writeFile(join("public/stills", file), Buffer.from(data, "base64"));
      console.log(file);
    }
  }
}

// The live glass must take over without a jump, so its picture shows the very start, before the pour. All stops there.
const { identifier } = await send("Page.addScriptToEvaluateOnNewDocument", { source: `{
  const next = requestAnimationFrame;
  let over = false;
  window.requestAnimationFrame = (draw) => (over ? 0 : next(draw));
  new MutationObserver(() => { over = true; }).observe(document, { subtree: true, attributeFilter: ["data-live"] });
}` });
for (const theme of ["dark", "light"]) {
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: theme }] });
  for (const [name, [width, height, deviceScaleFactor]] of Object.entries(FIRST)) {
    const file = `${name}-${theme}.webp`;
    if (!file.includes(wanted)) continue;
    await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor, mobile: false });
    await send("Page.navigate", { url: SITE });
    for (let i = 0; i < 100 && !(await run('!!document.querySelector("[data-live]")')); i++) await wait(100);
    await run('document.head.insertAdjacentHTML("beforeend", "<style>canvas ~ div { visibility: hidden }</style>")');
    const { data } = await send("Page.captureScreenshot", { format: "webp", quality: 78 });
    await writeFile(join("public/stills", file), Buffer.from(data, "base64"));
    console.log(file);
  }
}
await send("Page.removeScriptToEvaluateOnNewDocument", { identifier });

// The items beside the burette are taken where they stand on the page, so each picture has the size of its place.
// The light on the wall runs through all of them, and would end at the edges of each picture. So it stays dark.
const dark = await send("Page.addScriptToEvaluateOnNewDocument", { source: `{
  const gl = WebGL2RenderingContext.prototype, find = gl.getUniformLocation;
  gl.getUniformLocation = function (program, name) { return name === "poolGlow" || name === "lamp" ? null : find.call(this, program, name); };
}` });
await send("Emulation.setDeviceMetricsOverride", { width: 2560, height: 1300, deviceScaleFactor: 1, mobile: false });
for (const theme of "row".includes(wanted) ? ["dark", "light"] : []) {
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: theme }, { name: "prefers-reduced-motion", value: "reduce" }] });
  await send("Page.navigate", { url: SITE });
  await wait(3000);
  await run('document.querySelector("#items").scrollIntoView()');
  for (let i = 0; i < 300 && !(await run('!!document.querySelector("[data-place]:empty")')); i++) await wait(100);
  const places = await run(`(async () => {
    document.head.insertAdjacentHTML("beforeend", "<style>canvas ~ div { visibility: hidden }</style>");
    await new Promise((done) => setTimeout(done, 700));
    return [...document.querySelectorAll("[data-place]")].map((place) => [place.dataset.place, place.getBoundingClientRect().toJSON()]);
  })()`);
  for (const [name, { x, y, width, height }] of places) {
    const { data } = await send("Page.captureScreenshot", { format: "webp", quality: 82, clip: { x, y: y + await run("scrollY"), width, height, scale: 1 } });
    await writeFile(join("public/stills", `row-${name}-${theme}.webp`), Buffer.from(data, "base64"));
    console.log(`row-${name}-${theme}.webp`);
  }
}
await send("Page.removeScriptToEvaluateOnNewDocument", dark);

// The section with both kinds of light, with other words, is the card.
if ("card.png".includes(wanted)) {
  await send("Emulation.setDeviceMetricsOverride", { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url: SITE });
  await wait(5000);
  await run(`(async () => {
    document.head.insertAdjacentHTML("beforeend", "<style>header, .nav, #light [role=slider] { display: none !important } #light [data-split] { height: 630px } #light .beside { translate: 0 -60px }</style>");
    for (const half of document.querySelectorAll("#light [data-split] .beside")) {
      half.querySelector("h2").textContent = "Lab glassware that knows how much it holds";
      half.querySelector("p").textContent = "For Three.js";
    }
    scrollTo({ top: document.querySelector("#light").getBoundingClientRect().top + scrollY, behavior: "instant" });
    await new Promise((done) => setTimeout(done, 3000));
  })()`);
  const { data } = await send("Page.captureScreenshot", { format: "png" });
  await writeFile("public/card.png", Buffer.from(data, "base64"));
}

close();
