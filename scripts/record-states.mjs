#!/usr/bin/env node
// Records a short video of one contract: every state side by side, then the element
// in use on its real screen. Needs agent-browser and ffmpeg.
// Usage: node record-states.mjs <contract-id>
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { createRunner, sleep } from "./lib/browser.mjs";
import { loadConfig, readJson, requireProjectRoot, selectContracts } from "./lib/common.mjs";

const ids = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
if (ids.length !== 1) {
  console.error("Usage: node record-states.mjs <contract-id>");
  process.exit(2);
}
const root = requireProjectRoot();
const config = loadConfig(root);
const contract = readJson(selectContracts(root, ids)[0]);
if (contract.kind === "theme") {
  console.error("A theme contract has no element to record. Record one of the contracts it affects.");
  process.exit(2);
}

const { previewUrl, ensureServer, browser, close } = createRunner(root, config);
const selector = `[data-ards-id="${contract.target.anchor}"]`;
const output = join(root, ".ards", "recordings", `${contract.id}.mp4`);
mkdirSync(join(root, ".ards", "recordings"), { recursive: true });

let recording = false;
try {
  await ensureServer();
  const desktop = contract.responsive.viewports.at(-1);
  browser(["set", "viewport", String(desktop.width), String(desktop.height)]);
  browser(["open", `${previewUrl}?contract=${contract.id}`]);
  browser(["wait", selector]);
  browser(["record", "start", output, "--cursor"]);
  recording = true;
  await sleep(2500); // every state, side by side

  if (contract.target.route) {
    browser(["open", `${config.devUrl}/${contract.target.route}`]);
    browser(["wait", selector]);
    await sleep(1000);
    browser(["hover", selector]);
    await sleep(1000);
    browser(["mouse", "move", "0", "0"]);
    browser(["press", "Tab"]);
    for (let i = 0; i < 30; i++) {
      const focused = browser(["eval", `document.activeElement === document.querySelector(${JSON.stringify(selector)})`]).data.result;
      if (focused === true || focused === "true") break;
      browser(["press", "Tab"]);
    }
    await sleep(1000);
    browser(["click", selector]);
    await sleep(3000); // whatever the developer wired: pending, result, error
  }
  browser(["record", "stop"]);
  recording = false;
  console.log(`Saved .ards/recordings/${contract.id}.mp4`);
} catch (error) {
  if (recording) browser(["record", "stop"], { allowFail: true });
  console.error(`Recording failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  close();
}
