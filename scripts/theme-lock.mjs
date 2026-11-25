#!/usr/bin/env node
// Shows or refreshes .ards/theme.lock.json (the hashes of the theme files).
// Usage: node theme-lock.mjs [--update]
// --update is for designers only: it runs when /ards-design has changed the theme.
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadConfig, loadRole, readJson, requireProjectRoot, sha256, themeFiles } from "./lib/common.mjs";

const update = process.argv.includes("--update");
const root = requireProjectRoot();
const config = loadConfig(root);
const lockFile = join(root, ".ards", "theme.lock.json");
const current = Object.fromEntries(themeFiles(root, config).map((rel) => [rel, sha256(join(root, rel))]));
const locked = existsSync(lockFile) ? (readJson(lockFile).files ?? {}) : {};

const changed = [...new Set([...Object.keys(current), ...Object.keys(locked)])].filter((rel) => current[rel] !== locked[rel]).sort();
if (changed.length === 0) {
  console.log(`Theme lock is up to date (${Object.keys(current).length} file(s)).`);
  process.exit(0);
}
console.log(`Theme files that differ from the lock:\n${changed.map((rel) => `  - ${rel}`).join("\n")}`);
if (!update) process.exit(1);
if (loadRole(root) !== "designer") {
  console.error("\nOnly a designer may change the theme. The lock was not updated.");
  process.exit(1);
}
writeFileSync(lockFile, `${JSON.stringify({ updatedAt: new Date().toISOString().slice(0, 10), files: current }, null, 2)}\n`);
console.log("\nTheme lock updated.");
