// Serves the repository with Vite and drives one headless Chrome over its debugging protocol.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync } from "node:fs";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const CHROMES = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
];

async function launch(flags) {
  const path = CHROMES.find((path) => path && existsSync(path));
  if (!path) throw new Error("Chrome not found. Set CHROME_PATH.");
  const profile = mkdtempSync(join(tmpdir(), "glassware-chrome-"));
  const child = spawn(path, [
    "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--disable-extensions", ...flags,
  ], { stdio: ["ignore", "ignore", "pipe"] });
  const address = await new Promise((resolve, reject) => {
    let log = "";
    child.stderr.on("data", (chunk) => {
      log += chunk;
      const found = log.match(/DevTools listening on (ws:\S+)/);
      if (found) resolve(found[1]);
    });
    child.on("exit", () => reject(new Error(`Chrome stopped: ${log}`)));
  });
  return { child, profile, address };
}

/** Opens the page at `path`, waits until it sets `window.ready`, and returns a way to run code in it. */
export async function open(path, flags = []) {
  const server = await createServer({
    root: ROOT, configFile: false, logLevel: "error", cacheDir: join(tmpdir(), "glassware-vite"),
    server: { host: "127.0.0.1", port: 5219, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true },
  });
  await server.listen();
  const { child, profile, address } = await launch(flags);
  const socket = new WebSocket(address), waiting = new Map(), errors = [];
  await new Promise((resolve, reject) => Object.assign(socket, { onopen: resolve, onerror: reject }));
  let id = 0, sessionId;
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    waiting.set(++id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params, sessionId }));
  });
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data), call = waiting.get(message.id);
    if (message.method === "Runtime.exceptionThrown") errors.push(message.params.exceptionDetails.exception?.description);
    if (message.method === "Runtime.consoleAPICalled" && message.params.type === "error")
      errors.push(message.params.args.map((arg) => arg.value ?? arg.description).join(" "));
    if (!call) return;
    waiting.delete(message.id);
    if (message.error) call.reject(new Error(message.error.message));
    else call.resolve(message.result);
  };

  async function run(expression) {
    const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  }

  async function close() {
    const gone = new Promise((resolve) => child.once("exit", resolve));
    sessionId = undefined;
    send("Browser.close").catch(() => child.kill());
    await gone;
    socket.close();
    await server.close();
    // Windows can lock a file of a closed Chrome for a while. What is left goes with the other temporary files.
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
  }

  try {
    const { targetId } = await send("Target.createTarget", { url: "about:blank" });
    ({ sessionId } = await send("Target.attachToTarget", { targetId, flatten: true }));
    await send("Runtime.enable");
    await send("Page.navigate", { url: `http://127.0.0.1:${server.httpServer.address().port}/${path}` });
    for (let waited = 0; !(await run("window.ready === true").catch(() => false)); waited += 100) {
      if (errors.length || waited > 30000) throw new Error(errors.join("\n") || `${path} did not get ready`);
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  } catch (error) {
    await close();
    throw error;
  }
  return { run, send, close, errors };
}
