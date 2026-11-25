// The project's dev server and the agent-browser session, shared by the render and record scripts.
import { execFileSync, spawn } from "node:child_process";

export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

export function createRunner(root, config) {
  const previewUrl = `${config.devUrl}${config.previewPath}`;
  const session = `ards-${process.pid}`;
  let server = null;

  async function answers(url, mustContain) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
      return mustContain ? response.ok && (await response.text()).includes(mustContain) : true;
    } catch {
      return false;
    }
  }
  const isOurServer = () => answers(previewUrl, "ARDS state preview");

  /** Use the running dev server if it is this project's, otherwise start one. */
  async function ensureServer() {
    if (await isOurServer()) return;
    if (await answers(config.devUrl)) {
      throw new Error(`${config.devUrl} is answering, but it is not this project's ARDS preview. Another app is using the port; change devUrl in .ards/config.json and the port of the dev script.`);
    }
    server = spawn(config.devCommand, { cwd: root, shell: true, stdio: "ignore", detached: true });
    for (let i = 0; i < 40; i++) {
      await sleep(500);
      if (await isOurServer()) return;
    }
    stopServer();
    throw new Error(`The dev server did not come up at ${previewUrl} (command: ${config.devCommand}).`);
  }

  function stopServer() {
    if (!server) return;
    try {
      process.kill(-server.pid);
    } catch {}
    server = null;
  }

  function browser(commandArgs, { allowFail = false } = {}) {
    try {
      const out = execFileSync("agent-browser", ["--session", session, "--json", ...commandArgs], {
        cwd: root,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
        maxBuffer: 32 * 1024 * 1024,
      });
      const parsed = JSON.parse(out.trim().split("\n").pop());
      if (!parsed.success && !allowFail) throw new Error(parsed.error ?? "agent-browser failed");
      return parsed;
    } catch (error) {
      if (allowFail) return { success: false, error: error.message, data: null };
      if (error.code === "ENOENT") throw new Error("agent-browser is not installed. Run: npm install -g agent-browser && agent-browser install");
      throw new Error(`agent-browser ${commandArgs.join(" ")}: ${error.stdout?.trim() || error.message}`);
    }
  }

  function close() {
    browser(["close"], { allowFail: true });
    stopServer();
  }

  return { previewUrl, ensureServer, browser, evaluate: (js) => browser(["eval", js]).data.result, close };
}
