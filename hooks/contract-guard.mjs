#!/usr/bin/env node
// Before Claude edits a file in a project connected to ARDS: a developer may not edit a
// contract (.ards/contracts/). The role comes from the uncommitted .ards/local.json, so this
// is a guard against accidents; the real boundary is the review's authorship check.
import { existsSync, readFileSync } from "node:fs";
import { dirname, relative, resolve, sep } from "node:path";
import { findProjectRoot, loadRole } from "../scripts/lib/common.mjs";

let input;
try {
  input = JSON.parse(readFileSync(0, "utf8"));
} catch {
  process.exit(0);
}
const filePath = input?.tool_input?.file_path ?? input?.tool_input?.notebook_path;
if (!filePath) process.exit(0);

const absolute = resolve(input.cwd ?? process.cwd(), filePath);
const root = findProjectRoot(existsSync(absolute) ? dirname(absolute) : dirname(dirname(absolute)));
if (!root) process.exit(0);

const rel = relative(root, absolute).split(sep).join("/");
if (rel.startsWith(".ards/contracts/") && loadRole(root) === "developer") {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: `ARDS: ${rel} is a design contract and only a designer may change it. If the contract is wrong, ask the designer to update it with /ards-design.`,
      },
    }),
  );
}
process.exit(0);
