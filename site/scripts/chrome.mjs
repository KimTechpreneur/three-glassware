import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME = process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";

/** Starts a Chrome without a window. `send` calls its developer protocol, and `run` gives the value of an expression in the page. */
export async function openChrome() {
  const profile = await mkdtemp(join(tmpdir(), "chrome-"));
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
  const close = () => {
    // A file that is still locked may stay behind, since more tries can take minutes.
    chrome.once("exit", () => rm(profile, { recursive: true, force: true, maxRetries: 1 }).catch(() => {}));
    send("Browser.close");
  };
  // No picture and no measure may depend on the scroll bar of one system.
  await send("Emulation.setScrollbarsHidden", { hidden: true });
  return { send, run, close };
}
