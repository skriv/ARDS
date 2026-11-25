#!/usr/bin/env node
// At the start of a session in a project connected to ARDS: is there a newer HeroUI,
// and does the local kit match the installed version? Asks the npm registry at most
// once a day (the answer is cached in .ards/tmp/). It only reports; nothing is updated here.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { findProjectRoot } from "../scripts/lib/common.mjs";

let input = {};
try {
  input = JSON.parse(readFileSync(0, "utf8"));
} catch {}
const root = findProjectRoot(input.cwd ?? process.cwd());
if (!root) process.exit(0);

const script = join(dirname(fileURLToPath(import.meta.url)), "..", "scripts", "heroui-update.mjs");
const run = spawnSync(process.execPath, [script, "check", "--json", "--max-age", "24"], { cwd: root, encoding: "utf8", timeout: 8000 });
let result;
try {
  result = JSON.parse(run.stdout);
} catch {
  process.exit(0);
}

const notes = [];
if (result.updateAvailable) {
  notes.push(`HeroUI ${result.latest} is available; this project is on ${result.installed}. Tell the user once, in one sentence, and offer /ards-update. Do not update on your own.`);
}
if (result.kitStale) {
  notes.push(`The local HeroUI kit (.ards/heroui/) is ${result.kit ?? "missing"} but the installed version is ${result.installed}. Run "heroui-kit.mjs sync" before reading HeroUI docs or source from it.`);
}
if (notes.length === 0) process.exit(0);
console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: `ARDS: ${notes.join(" ")}` } }));
