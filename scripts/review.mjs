#!/usr/bin/env node
// The script part of the ARDS review: the contract's layout and the project-wide checks.
// It then lists every scenario of the contract; /ards-code-review walks them on the wired
// screen and records the result of each one in the report.
// Usage: node review.mjs [contract-id ...] [--all] [--json]
//   default   the contracts this branch adds or changes (compared with baseBranch, "main"),
//             or, for a batch stacked on an open one, compared with that parent batch:
//             never the contracts of earlier pull requests, merged or still open;
//             a design batch carries several, and the report gives a verdict per contract
//   --all     every contract in .ards/contracts/
// Writes .ards/reports/review.md and exits 0 only when every script check passed.
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { batchParent, changedContracts, contractId, git, listContracts, loadConfig, parseContract, requireProjectRoot, selectContracts } from "./lib/common.mjs";

const args = process.argv.slice(2);
const asJson = args.includes("--json");
const ids = args.filter((arg) => !arg.startsWith("--"));
const here = dirname(fileURLToPath(import.meta.url));
const root = requireProjectRoot();
const config = loadConfig(root);

const contracts = ids.length ? selectContracts(root, ids) : args.includes("--all") ? listContracts(root) : changedContracts(root, batchParent(root, config.baseBranch ?? "main").ref, { fallback: false });
const contractIds = contracts.map(contractId);

function run(script, extra) {
  const result = spawnSync(process.execPath, [join(here, script), ...extra, "--json"], { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  try {
    return JSON.parse(result.stdout);
  } catch {
    return { ok: false, results: [{ id: script, checks: [{ id: "run", status: "fail", message: (result.stderr || result.stdout || "no output").trim() }] }] };
  }
}

const noContract = { ok: false, results: [{ id: "contract", checks: [{ id: "contract", status: "fail", message: "no contract changed on this branch; name the contract ids, or pass --all for every contract" }] }] };
const stages = [
  ["Contract", contracts.length ? run("validate-contract.mjs", contractIds) : noContract],
  ["Project checks", run("static-check.mjs", ["--phase", "review"])],
];

const ok = stages.every(([, stage]) => stage.ok);
const count = (status) => stages.flatMap(([, stage]) => stage.results.flatMap((result) => result.checks)).filter((check) => check.status === status).length;

const lines = [];
lines.push(`# ARDS code review — ${ok ? "scripts PASS, scenarios TO CHECK" : "FAIL"}`);
lines.push("");
lines.push(`Branch \`${git(root, ["rev-parse", "--abbrev-ref", "HEAD"]) ?? "?"}\` at \`${git(root, ["rev-parse", "--short", "HEAD"]) ?? "?"}\`${git(root, ["status", "--porcelain"]) ? " (with uncommitted changes)" : ""}. Contract(s): ${contractIds.map((id) => `\`${id}\``).join(", ") || "none"}. ${count("pass")} script checks passed, ${count("fail")} failed, ${count("warn")} warnings.`);
lines.push("");
// Per contract: its own layout, and the project-check failures in the files of its Scope. A
// failure in a file no contract lists blocks the whole pull request.
const stageResults = (title) => stages.find(([name]) => name === title)[1].results;
const projectFailures = stageResults("Project checks").flatMap((result) => result.checks).filter((check) => check.status === "fail");
const perContract = contracts.map((file) => {
  const id = contractId(file);
  const contract = parseContract(file);
  const layout = stageResults("Contract").find((result) => result.id === id);
  const layoutFailed = layout ? layout.checks.filter((check) => check.status === "fail").length : 1;
  const own = projectFailures.filter((check) => check.file && contract.scope.includes(check.file));
  return { id, name: contract.name ?? id, version: contract.version, scenarios: contract.scenarios.length, layoutFailed, projectFailed: own.length, ok: layoutFailed === 0 && own.length === 0 };
});
const claimed = new Set(contracts.flatMap((file) => parseContract(file).scope));
const unowned = projectFailures.filter((check) => !check.file || !claimed.has(check.file));

lines.push(ok ? "The script checks pass. The verdict depends on the scenarios below: every one must pass on the wired screen; then a person decides on the merge." : "Do not merge yet: the items marked FAIL break the contract or the project rules.");
if (perContract.length > 1 || unowned.length) {
  lines.push("", "## Verdict per contract", "", "| Contract | Layout | Project checks in its Scope | Scenarios | Verdict |", "| --- | --- | --- | --- | --- |");
  for (const entry of perContract)
    lines.push(`| ${entry.name} · v${entry.version ?? "?"} (\`${entry.id}\`) | ${entry.layoutFailed ? `FAIL (${entry.layoutFailed})` : "PASS"} | ${entry.projectFailed ? `FAIL (${entry.projectFailed})` : "PASS"} | ${entry.scenarios} TO CHECK | ${entry.ok ? "TO CHECK" : "FAIL"} |`);
  if (unowned.length)
    lines.push("", `${unowned.length} project check(s) failed in files no contract lists (${[...new Set(unowned.map((check) => check.file ?? check.id))].join(", ")}): they block the whole pull request, whichever contract is moved out.`);
  if (perContract.length > 1)
    lines.push("", "A contract whose verdict ends FAIL can be moved to its own pull request so the rest can merge: `node <ARDS>/scripts/batch.mjs split <id>` (the designer's decision).");
}
for (const [title, stage] of stages) {
  lines.push("", `## ${title} — ${stage.ok ? "PASS" : "FAIL"}`);
  for (const result of stage.results) {
    const failed = result.checks.filter((check) => check.status === "fail");
    const warned = result.checks.filter((check) => check.status === "warn");
    lines.push("", `### ${result.id}`, "", `${result.checks.filter((check) => check.status === "pass").length} passed, ${failed.length} failed.`);
    if (failed.length + warned.length > 0) {
      lines.push("", "| Result | Check | What is wrong | Where |", "| --- | --- | --- | --- |");
      for (const check of [...failed, ...warned]) {
        const where = check.file ? `${check.file}${check.line ? `:${check.line}` : ""}` : "";
        lines.push(`| ${check.status.toUpperCase()} | ${check.id} | ${check.message.replaceAll("|", "\\|")} | ${where} |`);
      }
    }
  }
}

lines.push("", "## Scenarios — TO CHECK", "", "Run each scenario on the wired screen, as its contract's Verification section says, contract by contract and in order: each contract is one flow. Replace TO CHECK with PASS, FAIL or SKIPPED and write what was seen.");
for (const file of contracts) {
  const contract = parseContract(file);
  lines.push("", `### ${contract.name ?? contractId(file)} · v${contract.version ?? "?"} (\`.ards/contracts/${contractId(file)}.md\`)`, "", "| Result | ID | Action or condition | Expected observation | Seen |", "| --- | --- | --- | --- | --- |");
  for (const scenario of contract.scenarios) lines.push(`| TO CHECK | ${scenario.id} | ${scenario.action} | ${scenario.expected} | |`);
}

const reportFile = join(root, ".ards", "reports", "review.md");
mkdirSync(dirname(reportFile), { recursive: true });
writeFileSync(reportFile, `${lines.join("\n")}\n`);

if (asJson) console.log(JSON.stringify({ ok, contracts: contractIds, perContract, unowned: unowned.map(({ id, file, line, message }) => ({ id, file, line, message })), report: ".ards/reports/review.md", stages: Object.fromEntries(stages) }, null, 2));
else {
  console.log(lines.join("\n"));
  console.log(`\nReport saved to .ards/reports/review.md`);
}
process.exit(ok ? 0 : 1);
