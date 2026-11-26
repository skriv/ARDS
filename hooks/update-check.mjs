#!/usr/bin/env node
// At the start of a session in a project connected to ARDS: do the project's shadcn/ui
// components still match the registry, and is a newer shadcn CLI out? Checks at most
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

const script = join(dirname(fileURLToPath(import.meta.url)), "..", "scripts", "shadcn-update.mjs");
const run = spawnSync(process.execPath, [script, "check", "--json", "--max-age", "24"], { cwd: root, encoding: "utf8", timeout: 55000 });
let result;
try {
  result = JSON.parse(run.stdout);
} catch {
  process.exit(0);
}

const notes = [];
if (result.differ?.length) {
  notes.push(`${result.differ.length} shadcn/ui component(s) differ from the registry (${result.differ.map((item) => item.component).join(", ")}): an upstream update or a local edit. Tell the user once, in one sentence, and offer /ards-update. Do not update on your own.`);
}
if (result.error && result.designSystem?.missingVars?.length) {
  notes.push(`${result.error} Tell the user once: without it components cannot be checked or added from the design system.`);
}
const ds = result.designSystem;
if (ds?.update) notes.push(`${ds.name} ${ds.latest} is released; this project is pinned to ${ds.ref}. Tell the user once and offer /ards-update. Do not update on your own.`);
if (result.cliUpdate) notes.push(`shadcn ${result.cliLatest} is available; this project has ${result.cli}. Mention it with the above; /ards-update applies it.`);
if (notes.length === 0) process.exit(0);
console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: `ARDS: ${notes.join(" ")}` } }));
