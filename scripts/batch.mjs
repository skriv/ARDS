#!/usr/bin/env node
// A design batch: every change a designer makes until they say "open the pull request".
// It lives on one branch, design/<batch>, with one commit per contract (code, contract and
// video together), so one change can be reverted or moved to its own pull request.
//
// Usage (from the project root):
//   node batch.mjs status [--json]        contracts on this branch, their commits, overlaps,
//                                         changes outside every contract, uncommitted work
//   node batch.mjs pr-body [--json]       the pull request title and description, written to
//                                         .ards/reports/pr-body.md
//   node batch.mjs split <id> [--apply]   move one contract to its own branch design/<id>
//                                         (cherry-pick its commits) and revert them here;
//                                         without --apply, only print the plan
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { changedContracts, contractId, git, loadConfig, parseContract, requireProjectRoot } from "./lib/common.mjs";

const args = process.argv.slice(2);
const command = args[0];
const asJson = args.includes("--json");
const root = requireProjectRoot();
const config = loadConfig(root);
const base = config.baseBranch ?? "main";
const top = git(root, ["rev-parse", "--show-toplevel"]);
if (!top) fail("This project is not a git repository.");

const toProject = (repoPath) => relative(root, resolve(top, repoPath)).split(sep).join("/");
const inProject = (rel) => rel && !rel.startsWith("..");
const lines = (text) => (text ?? "").split("\n").filter(Boolean);

function fail(message, code = 2) {
  console.error(message);
  process.exit(code);
}

/** Everything known about the batch on the current branch. */
function readBatch() {
  const branch = git(root, ["rev-parse", "--abbrev-ref", "HEAD"]);
  const mergeBase = git(root, ["merge-base", "HEAD", base]);
  if (!mergeBase) fail(`Cannot find where this branch left ${base}.`);
  const commits = lines(git(root, ["log", "--reverse", "--format=%H%x09%h%x09%s", `${mergeBase}..HEAD`])).map((row) => {
    const [sha, short, subject] = row.split("\t");
    const files = lines(git(root, ["diff-tree", "--no-commit-id", "--name-only", "-r", sha])).map(toProject).filter(inProject);
    return { sha, short, subject, files };
  });
  const uncommitted = lines(git(root, ["-c", "status.relativePaths=false", "status", "--porcelain", "--untracked-files=all", "--", "."]))
    .map((row) => toProject(row.slice(3).replace(/^.* -> /, "")))
    .filter(inProject);

  const contracts = changedContracts(root, base, { fallback: false }).map((file) => {
    const id = contractId(file);
    const parsed = parseContract(file);
    const rel = `.ards/contracts/${id}.md`;
    const video = `.ards/recordings/${id}.mp4`;
    return {
      id,
      name: parsed.name ?? id,
      version: parsed.version,
      intro: parsed.intro,
      integration: parsed.sectionText("Integration"),
      scope: parsed.scope,
      file: rel,
      video: existsSync(join(root, video)) ? video : null,
      commits: commits.filter((commit) => commit.files.includes(rel) || commit.files.includes(video)).map((commit) => commit.short),
      uncommitted: uncommitted.filter((path) => path === rel || parsed.scope.includes(path) || path === video),
    };
  });

  const contractOf = (path) => contracts.filter((contract) => contract.file === path || contract.scope.includes(path) || contract.video === path).map((contract) => contract.id);
  const changed = new Set([...commits.flatMap((commit) => commit.files), ...uncommitted]);
  const outside = [...changed].filter((path) => !path.startsWith(".ards/") && contractOf(path).length === 0).sort();

  const shared = {};
  for (const contract of contracts) for (const path of contract.scope) (shared[path] ??= []).push(contract.id);
  const overlaps = Object.entries(shared)
    .filter(([, ids]) => ids.length > 1)
    .map(([path, ids]) => ({ path, contracts: ids, sharedComponent: path.includes("/components/ui/") }));

  const owns = (commit, contract) => commit.files.includes(contract.file) || commit.files.includes(`.ards/recordings/${contract.id}.mp4`);
  const mixed = commits
    .map((commit) => ({ ...commit, contracts: contracts.filter((contract) => owns(commit, contract)).map((contract) => contract.id) }))
    .filter((commit) => commit.contracts.length > 1)
    .map(({ short, subject, contracts: ids }) => ({ commit: short, subject, contracts: ids }));
  const loose = commits
    .filter((commit) => !contracts.some((contract) => owns(commit, contract)))
    .map(({ short, subject }) => ({ commit: short, subject }));

  return { branch, base, mergeBase: mergeBase.slice(0, 7), commits, uncommitted, contracts, overlaps, outside, mixed, loose };
}

function status() {
  const batch = readBatch();
  if (asJson) return console.log(JSON.stringify({ ...batch, commits: batch.commits.map(({ short, subject }) => ({ commit: short, subject })) }, null, 2));
  const out = [];
  out.push(`Batch on branch ${batch.branch} (base ${batch.base}, left it at ${batch.mergeBase}): ${batch.contracts.length} contract(s), ${batch.commits.length} commit(s).`);
  if (batch.branch === batch.base) out.push(`WARN  you are on ${batch.base} itself; a batch lives on its own branch, design/<batch>.`);
  for (const [index, contract] of batch.contracts.entries()) {
    out.push("", `${index + 1}. ${contract.name} · v${contract.version ?? "?"} (${contract.file})`);
    out.push(`   commits: ${contract.commits.join(", ") || "none yet"}${contract.uncommitted.length ? `; uncommitted: ${contract.uncommitted.join(", ")}` : ""}`);
    out.push(`   scope: ${contract.scope.join(", ") || "—"}`);
    out.push(`   video: ${contract.video ?? "none"}`);
  }
  if (batch.overlaps.length) {
    out.push("", "Shared files (several contracts run through them; check their scenarios together):");
    for (const overlap of batch.overlaps) out.push(`  ${overlap.path} — ${overlap.contracts.join(", ")}${overlap.sharedComponent ? " (shadcn component)" : ""}`);
  }
  if (batch.outside.length) out.push("", "WARN  changed files outside every contract's Scope:", ...batch.outside.map((path) => `  ${path}`));
  if (batch.mixed.length) out.push("", "WARN  commits that change several contracts (they cannot be split apart):", ...batch.mixed.map((commit) => `  ${commit.commit} ${commit.subject} — ${commit.contracts.join(", ")}`));
  if (batch.loose.length) out.push("", "Commits without a contract:", ...batch.loose.map((commit) => `  ${commit.commit} ${commit.subject}`));
  const pending = batch.uncommitted.filter((path) => !path.startsWith(".ards/reports/") && !path.startsWith(".ards/tmp/"));
  if (pending.length) out.push("", "Uncommitted:", ...pending.map((path) => `  ${path}`));
  console.log(out.join("\n"));
}

/** A link to a file on the batch branch: a GitHub URL when origin is on GitHub, else the path. */
function fileLink(batch, projectPath) {
  const repoPath = relative(top, join(root, projectPath)).split(sep).join("/");
  const origin = git(root, ["remote", "get-url", "origin"]) ?? "";
  const match = origin.match(/github\.com[:/]([^/]+\/[^/]+?)(?:\.git)?$/);
  return match ? `[\`${projectPath}\`](https://github.com/${match[1]}/blob/${encodeURI(batch.branch)}/${encodeURI(repoPath)})` : `\`${repoPath}\``;
}

function prBody() {
  const batch = readBatch();
  if (batch.contracts.length === 0) fail("No contract on this branch: nothing to put in a pull request.");
  const { contracts } = batch;
  const title = contracts.length === 1 ? `Design: ${contracts[0].name}` : `Design: ${contracts.length} changes — ${contracts.map((contract) => contract.name).join(", ")}`;
  const md = [];
  md.push(
    contracts.length === 1
      ? "This pull request carries one design change with its contract."
      : `This pull request carries ${contracts.length} design changes, one commit and one contract each, in the order they were made.`,
    "",
    "| # | Change | Contract | Video |",
    "| --- | --- | --- | --- |",
  );
  contracts.forEach((contract, index) =>
    md.push(`| ${index + 1} | ${contract.name} · v${contract.version ?? "?"} | ${fileLink(batch, contract.file)} | ${contract.video ? fileLink(batch, contract.video) : "—"} |`),
  );
  md.push("", "## What changed");
  contracts.forEach((contract, index) => md.push("", `### ${index + 1}. ${contract.name} · v${contract.version ?? "?"}`, "", contract.intro));
  md.push("", "## What the developer wires");
  if (contracts.some((contract) => contract.integration.includes(".sample."))) md.push("", "Sample data first: every `<Name>.sample.ts` listed here must be replaced before the review can pass.");
  contracts.forEach((contract, index) => md.push("", `### ${index + 1}. ${contract.name}`, "", contract.integration || "Nothing to wire."));
  if (batch.overlaps.length) {
    md.push("", "## Shared files", "", "Several changes run through these files; check their scenarios together:", "");
    for (const overlap of batch.overlaps) md.push(`- \`${overlap.path}\` — ${overlap.contracts.join(", ")}`);
  }
  md.push(
    "",
    "## Review",
    "",
    "Run `/ards-code-review` after wiring: it walks every scenario of every contract above on the wired screen and gives a verdict per contract. If one contract fails, it can be moved to its own pull request and the rest merged.",
  );
  const body = `${md.join("\n")}\n`;
  const file = join(root, ".ards", "reports", "pr-body.md");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, body);
  if (asJson) console.log(JSON.stringify({ title, body, file: ".ards/reports/pr-body.md", contracts: contracts.map((contract) => contract.id) }, null, 2));
  else console.log(`${title}\n\n${body}\nSaved to .ards/reports/pr-body.md`);
}

function split(id) {
  if (!id) fail("Usage: batch.mjs split <contract-id> [--apply]");
  const batch = readBatch();
  const contract = batch.contracts.find((entry) => entry.id === id);
  if (!contract) fail(`"${id}" is not a contract of this batch (${batch.contracts.map((entry) => entry.id).join(", ") || "none"}).`);
  if (batch.branch === batch.base) fail(`You are on ${batch.base}; switch to the batch branch first.`);
  if (contract.commits.length === 0) fail(`"${id}" has no commit yet; commit it first, or just drop its uncommitted changes.`);
  const own = batch.commits.filter((commit) => contract.commits.includes(commit.short));
  const mixed = own.filter((commit) => batch.mixed.some((entry) => entry.commit === commit.short));
  if (mixed.length) fail(`Cannot split "${id}": ${mixed.map((commit) => commit.short).join(", ")} also change other contracts.`);
  const others = batch.commits.filter((commit) => !own.includes(commit) && commit.files.some((path) => contract.scope.includes(path)));
  const target = `design/${id}`;
  const exists = git(root, ["rev-parse", "--verify", "--quiet", `refs/heads/${target}`]);

  const plan = [
    `Move "${contract.name}" (${id}) out of ${batch.branch}:`,
    `  1. new branch ${target} from ${batch.base}, cherry-pick ${own.map((commit) => commit.short).join(", ")}`,
    `  2. on ${batch.branch}, revert ${[...own].reverse().map((commit) => commit.short).join(", ")} (new commits; history is kept)`,
  ];
  if (others.length) plan.push(`  WARN  other commits of this batch also touch its files (${others.map((commit) => commit.short).join(", ")}); the revert or the cherry-pick may conflict.`);
  if (exists) plan.push(`  STOP  branch ${target} already exists; rename or delete it first.`);
  if (!args.includes("--apply") || exists) {
    console.log(plan.join("\n"));
    if (!exists) console.log("\nRun again with --apply to do it.");
    return process.exit(exists ? 1 : 0);
  }
  const dirty = batch.uncommitted.filter((path) => !path.startsWith(".ards/reports/") && !path.startsWith(".ards/tmp/"));
  if (dirty.length) fail(`Commit or stash the uncommitted changes first: ${dirty.join(", ")}`);

  const run = (gitArgs) => execFileSync("git", gitArgs, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  try {
    run(["switch", "-c", target, batch.base]);
    run(["cherry-pick", ...own.map((commit) => commit.sha)]);
    run(["switch", batch.branch]);
    run(["revert", "--no-edit", ...[...own].reverse().map((commit) => commit.sha)]);
  } catch (error) {
    console.error(`Stopped: ${(error.stderr || error.message).trim()}`);
    console.error(`Resolve it by hand (git cherry-pick --abort / git revert --abort), then git switch ${batch.branch}.`);
    process.exit(1);
  }
  console.log(`${plan.join("\n")}\n\nDone: ${target} carries "${contract.name}"; ${batch.branch} no longer does.`);
}

if (command === "status") status();
else if (command === "pr-body") prBody();
else if (command === "split") split(args[1]);
else fail("Usage: batch.mjs status [--json] | pr-body [--json] | split <id> [--apply]");
