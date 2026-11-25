#!/usr/bin/env node
// The whole ARDS review in one run: contract validity, static check, render check.
// Usage: node review.mjs [contract-id ...] [--static-only] [--json]
// Writes .ards/reports/review.md and exits 0 only when everything passed.
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { git, requireProjectRoot } from "./lib/common.mjs";

const args = process.argv.slice(2);
const asJson = args.includes("--json");
const staticOnly = args.includes("--static-only");
const ids = args.filter((arg) => !arg.startsWith("--"));
const here = dirname(fileURLToPath(import.meta.url));
const root = requireProjectRoot();

function run(script, extra) {
  const result = spawnSync(process.execPath, [join(here, script), ...ids, ...extra, "--json"], { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  try {
    return JSON.parse(result.stdout);
  } catch {
    return { ok: false, results: [{ id: script, checks: [{ id: "run", status: "fail", message: (result.stderr || result.stdout || "no output").trim() }] }] };
  }
}

const stages = [
  ["Contract", run("validate-contract.mjs", ["--require-baselines"])],
  ["Code against contract", run("static-check.mjs", ["--phase", "review"])],
];
if (!staticOnly) stages.push(["States in the browser", run("render-states.mjs", [])]);

const ok = stages.every(([, stage]) => stage.ok);
const count = (status) => stages.flatMap(([, stage]) => stage.results.flatMap((result) => result.checks)).filter((check) => check.status === status).length;

const lines = [];
lines.push(`# ARDS code review — ${ok ? "PASS" : "FAIL"}`);
lines.push("");
lines.push(`Branch \`${git(root, ["rev-parse", "--abbrev-ref", "HEAD"]) ?? "?"}\` at \`${git(root, ["rev-parse", "--short", "HEAD"]) ?? "?"}\`${git(root, ["status", "--porcelain"]) ? " (with uncommitted changes)" : ""}. ${count("pass")} passed, ${count("fail")} failed, ${count("warn")} warnings.`);
lines.push("");
lines.push(ok ? "Every contract holds. This is a recommendation; a person decides on the merge." : "Do not merge yet: the items marked FAIL break a design contract.");
for (const [title, stage] of stages) {
  lines.push("", `## ${title} — ${stage.ok ? "PASS" : "FAIL"}`);
  for (const result of stage.results) {
    const failed = result.checks.filter((check) => check.status === "fail");
    const warned = result.checks.filter((check) => check.status === "warn");
    lines.push("", `### ${result.id}`, "", `${result.checks.filter((check) => check.status === "pass").length} passed, ${failed.length} failed.`);
    if (failed.length + warned.length > 0) {
      lines.push("", "| Result | Check | What is wrong | Where |", "| --- | --- | --- | --- |");
      for (const check of [...failed, ...warned]) {
        const where = check.file ? `${check.file}${check.line ? `:${check.line}` : ""}` : (check.diff ?? "");
        lines.push(`| ${check.status.toUpperCase()} | ${check.id} | ${check.message.replaceAll("|", "\\|")} | ${where} |`);
      }
    }
  }
}
const reportFile = join(root, ".ards", "reports", "review.md");
mkdirSync(dirname(reportFile), { recursive: true });
writeFileSync(reportFile, `${lines.join("\n")}\n`);

if (asJson) console.log(JSON.stringify({ ok, report: ".ards/reports/review.md", stages: Object.fromEntries(stages) }, null, 2));
else {
  console.log(lines.join("\n"));
  console.log(`\nReport saved to .ards/reports/review.md`);
}
process.exit(ok ? 0 : 1);
