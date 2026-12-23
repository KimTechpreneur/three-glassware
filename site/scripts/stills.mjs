// Takes the pictures that stand in for the glass before it plays and in browsers without WebGL. Needs `npm run dev` in another window.
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";

const SITE = "http://127.0.0.1:5217/three-glassware/";
const PAGES = ["kit/", "items/beaker/", "items/conical-flask/", "items/burette/", "items/pipette/"];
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

/** Shows one view alone, in the corner of the window. */
const alone = (name, width, height) => `(async () => {
  const view = document.querySelector('[data-still="${name}"]');
  document.head.querySelector("#alone")?.remove();
  document.head.insertAdjacentHTML("beforeend", \`<style id="alone">
    body * { visibility: hidden } canvas { visibility: visible }
    [data-still="${name}"] { position: fixed !important; inset: 0 auto auto 0 !important; width: ${width}px !important; height: ${height}px !important; margin: 0 !important }
  </style>\`);
  scrollTo(0, 0);
  dispatchEvent(new Event("scroll"));
  await new Promise((done) => setTimeout(done, 1500));
  return "live" in view.dataset;
})()`;

await mkdir("public/stills", { recursive: true });
await send("Emulation.setDeviceMetricsOverride", { width: 1536, height: 1000, deviceScaleFactor: 1, mobile: false });
const done = new Set();
for (const theme of ["dark", "light"]) {
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: theme }, { name: "prefers-reduced-motion", value: "reduce" }] });
  for (const page of PAGES) {
    await send("Page.navigate", { url: SITE + page });
    await wait(5000);
    for (const name of await run("[...new Set([...document.querySelectorAll('[data-still]')].map((view) => view.dataset.still))]")) {
      const file = `${name}-${theme}.webp`;
      if (done.has(file)) continue;
      done.add(file);
      const [width, height] = name.endsWith("-tall") ? [1200, 1000] : [1536, 640];
      if (!(await run(alone(name, width, height)))) throw new Error(`${file} did not play`);
      const { data } = await send("Page.captureScreenshot", { format: "webp", quality: 82, clip: { x: 0, y: 0, width, height, scale: 1 } });
      await writeFile(join("public/stills", file), Buffer.from(data, "base64"));
      console.log(file);
    }
  }
}
chrome.once("exit", () => rm(profile, { recursive: true, force: true, maxRetries: 10 }));
send("Browser.close");
