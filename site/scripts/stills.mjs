// Takes the pictures that stand in for the glass before it plays and in browsers without WebGL, and the card for shared links.
// Needs `npm run dev` in another window. `npm run stills -- beaker` takes those with that word in their name.
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";

const SITE = "http://127.0.0.1:5217/three-glassware/";
const named = async (file, key) => [...(await readFile(`src/content/${file}.ts`, "utf8")).matchAll(new RegExp(`${key}: "([^"]+)"`, "g"))].map(([, name]) => name);
const PAGES = [
  "", "kit/", "items/",
  ...[...await named("items", "slug"), ...await named("extras", "slug")].map((slug) => `items/${slug}/`),
  ...(await named("scenes", "name")).map((name) => `scenes/${name}/`),
];
/** Sizes in pixels. A scene with controls keeps the height that it has on the page. */
const SIZES = { pairs: [1920, 640], titration: [1268, 528], "boiling-flask": [1268, 528] };
/** The first screen: a phone with sharp pixels, and a window with words beside the glass. Both are wider than most screens, which cut the rest off. */
const FIRST = { first: [480, 950, 1.5], "first-wide": [2100, 900, 1] };
const wanted = process.argv[2] ?? "";
const CHROME = process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";

const profile = await mkdtemp(join(tmpdir(), "stills-"));
const chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run"], { stdio: ["ignore", "ignore", "pipe"] });
const address = await new Promise((found) => {
  let log = "";
  chrome.stderr.on("data", (text) => (log += text) && log.match(/ws:\S+/) && found(log.match(/ws:\S+/)[0]));
});
const [tab] = await (await fetch(address.replace("ws", "http").replace(/\/devtools.*/, "/json"))).json();
const socket = new WebSocket(tab.webSocketDebuggerUrl), waiting = new Map();
await new Promise((open) => (socket.onopen = open));
socket.onmessage = ({ data }) => {
  const { id, result } = JSON.parse(data);
  waiting.get(id)?.(result);
};
let calls = 0;
const send = (method, params = {}) => new Promise((done) => {
  waiting.set(++calls, done);
  socket.send(JSON.stringify({ id: calls, method, params }));
});
const run = async (expression) => (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result.value;

/** Shows one view alone, in the corner of the window. Where the page has it in both themes, it takes the one that was asked for. */
const alone = (name, theme, width, height) => `(async () => {
  const view = [...document.querySelectorAll('[data-still="${name}"]')].find((one) => getComputedStyle(one).colorScheme === "${theme}");
  view.closest("[data-crop]")?.removeAttribute("data-crop");
  document.querySelector("[data-alone]")?.removeAttribute("data-alone");
  view.dataset.alone = "";
  document.head.querySelector("#alone")?.remove();
  document.head.insertAdjacentHTML("beforeend", \`<style id="alone">
    body *, ::before, ::after { visibility: hidden } canvas { visibility: visible }
    :is([data-still], div.fixed):not([data-alone]) { display: none }
    [data-alone] { position: fixed !important; inset: 0 auto auto 0 !important; width: ${width}px !important; height: ${height}px !important; margin: 0 !important }
  </style>\`);
  scrollTo(0, 0);
  dispatchEvent(new Event("scroll"));
  await new Promise((done) => setTimeout(done, 700));
  for (let i = 0; i < 100 && !("live" in view.dataset); i++) await new Promise((done) => setTimeout(done, 100));
  await new Promise((done) => setTimeout(done, 700));
  return "live" in view.dataset;
})()`;

await mkdir("public/stills", { recursive: true });
await send("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1000, deviceScaleFactor: 1, mobile: false });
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
      const [width, height] = name.endsWith("-tall") ? [1200, 1000] : SIZES[name] ?? [1536, 640];
      if (!(await run(alone(name, theme, width, height)))) throw new Error(`${file} did not play`);
      const { data } = await send("Page.captureScreenshot", { format: "webp", quality: 82, clip: { x: 0, y: 0, width, height, scale: 1 } });
      await writeFile(join("public/stills", file), Buffer.from(data, "base64"));
      console.log(file);
    }
  }
}

await send("Emulation.setScrollbarsHidden", { hidden: true });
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

chrome.once("exit", () => rm(profile, { recursive: true, force: true, maxRetries: 10 }));
send("Browser.close");
