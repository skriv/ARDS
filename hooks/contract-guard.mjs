#!/usr/bin/env node
// Keeps the two roles apart while Claude edits files in a project connected to ARDS.
//   pre:  a developer may not edit the theme, contracts, previews or baselines.
//   post: after an edit to a file under a contract, remind what the contract expects.
// The role comes from the uncommitted .ards/local.json, so this is a guard against
// accidents. The real boundary is the review (theme lock and authorship checks).
import { existsSync, readFileSync } from "node:fs";
import { dirname, relative, resolve, sep } from "node:path";
import { findProjectRoot, listContracts, loadConfig, loadRole, matchesAny, readJson } from "../scripts/lib/common.mjs";

const mode = process.argv[2];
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
if (rel.startsWith("..")) process.exit(0);
const config = loadConfig(root);
const role = loadRole(root);
const say = (output) => {
  console.log(JSON.stringify(output));
  process.exit(0);
};

const isTheme = matchesAny(rel, config.themePaths ?? []);
const isContractData = /^\.ards\/(contracts|previews|baselines)\//.test(rel) || rel === ".ards/theme.lock.json";

if (mode === "pre") {
  if (role === "developer" && (isTheme || isContractData)) {
    say({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: isTheme
          ? `ARDS: ${rel} is a theme file, and only a designer may change the theme. Ask the designer to make this change with /ards-design. Do not work around this by editing styles elsewhere.`
          : `ARDS: ${rel} belongs to the design contract and only a designer may change it. If the contract is wrong, ask the designer to update it with /ards-design.`,
      },
    });
  }
  process.exit(0);
}

// post
const covering = [];
for (const file of listContracts(root)) {
  try {
    const contract = readJson(file);
    if (contract.target?.file === rel || (contract.target?.usedIn ?? []).includes(rel)) covering.push(contract);
  } catch {}
}
if (covering.length === 0 && !(isTheme && role === "designer")) process.exit(0);

const notes = covering.map((contract) =>
  role === "designer"
    ? `${rel} is under contract "${contract.id}". If the look or the states changed, update the contract and its preview, then save new baselines (render-states.mjs --update).`
    : `${rel} is under design contract "${contract.id}". Locked by the designer: ${contract.ownership.locked.join(", ")}. Yours to wire: ${contract.ownership.open.map((slot) => slot.prop).join(", ")}. Run /ards-code-review before asking for a merge.`,
);
if (isTheme && role === "designer") notes.push(`${rel} is a theme file: write a theme contract, update DESIGN.md, refresh the baselines of affected contracts and run theme-lock.mjs --update.`);
say({ hookSpecificOutput: { hookEventName: "PostToolUse", additionalContext: `ARDS: ${notes.join(" ")}` } });
