#!/usr/bin/env node
// Checks contracts (.ards/contracts/<id>.md, one per flow; a pull request may carry several) against their layout:
// title with version, intro, Scope, Integration, Acceptance scenarios, Verification.
// Usage: node validate-contract.mjs [contract-id ...] [--json]
import { existsSync } from "node:fs";
import { join } from "node:path";
import { contractId, parseContract, report, requireProjectRoot, selectContracts } from "./lib/common.mjs";

const args = process.argv.slice(2);
const asJson = args.includes("--json");
const ids = args.filter((arg) => !arg.startsWith("--"));

const root = requireProjectRoot();
const files = selectContracts(root, ids);
if (files.length === 0) {
  console.error("No contracts found in .ards/contracts/");
  process.exit(2);
}

const SECTIONS = ["Scope", "Integration", "Acceptance scenarios", "Verification"];
const HEADER = ["ID", "Action or condition", "Expected observation"];
const results = [];
let allOk = true;

for (const file of files) {
  const id = contractId(file);
  const rel = `.ards/contracts/${id}.md`;
  const checks = [];
  const add = (check, ok, message, line) => checks.push({ id: check, status: ok ? "pass" : "fail", message, ...(line ? { file: rel, line } : {}) });
  const contract = parseContract(file);

  add("id", /^[a-z0-9][a-z0-9-]*$/.test(id), `the file name "${id}.md" must be kebab-case`);
  add("title", contract.version !== null, contract.version !== null ? `${contract.name}, v${contract.version}` : `the first line must be "# <name> contract · v<N>", found "${contract.heading}"`);
  add("intro", contract.intro.length > 0, "a paragraph under the title says what the flow is and what this version changed");
  const missing = SECTIONS.filter((name) => !contract.sections.includes(name));
  add("sections", missing.length === 0, missing.length ? `missing section(s): ${missing.map((name) => `## ${name}`).join(", ")}` : `${SECTIONS.join(", ")} are present`);
  for (const name of SECTIONS) {
    if (contract.sections.includes(name)) add(`section:${name}`, contract.sectionText(name).length > 0, `## ${name} must not be empty`);
  }

  if (contract.sections.includes("Scope")) {
    add("scope", contract.scope.length > 0, contract.scope.length ? `${contract.scope.length} file(s) in scope` : "## Scope lists the files the flow runs through, one `path` per bullet");
    for (const path of contract.scope) add(`scope:${path}`, existsSync(join(root, path)), `${path} must exist`);
  }

  if (contract.sections.includes("Acceptance scenarios")) {
    const headerOk = contract.header.length === 3 && HEADER.every((cell, i) => contract.header[i] === cell);
    add("scenario-table", headerOk, headerOk ? "table columns: ID | Action or condition | Expected observation" : `the scenario table must have the columns ${HEADER.join(" | ")}`);
    add("scenarios", contract.scenarios.length > 0, contract.scenarios.length ? `${contract.scenarios.length} scenario(s)` : "at least one scenario is required");
    const seen = new Set();
    for (const scenario of contract.scenarios) {
      const problems = [];
      if (!/^[A-Z]{1,3}\d{2,}$/.test(scenario.id)) problems.push(`ID "${scenario.id}" must be a short prefix and two digits, e.g. S01`);
      if (seen.has(scenario.id)) problems.push(`ID ${scenario.id} is used twice`);
      if (!scenario.action || !scenario.expected) problems.push("action and expected observation must both be filled in");
      if (scenario.extra) problems.push("a row has more than three cells (escape a | inside text as \\|)");
      seen.add(scenario.id);
      if (problems.length) add(`scenario:${scenario.id || "?"}`, false, problems.join("; "), scenario.line);
    }
    for (const ref of new Set([...contract.intro.matchAll(/\b([A-Z]{1,3}\d{2,})\b/g)].map((match) => match[1]))) {
      add(`intro-ref:${ref}`, seen.has(ref), `the intro names ${ref}, which must be a scenario in the table`);
    }
  }

  allOk = report(`${id} — ${contract.name ?? "contract"}`, checks, asJson) && allOk;
  results.push({ file: rel, id, checks });
}

if (asJson) console.log(JSON.stringify({ ok: allOk, results }, null, 2));
else console.log(allOk ? "\nAll contracts are valid." : "\nSome contracts are invalid.");
process.exit(allOk ? 0 : 1);
