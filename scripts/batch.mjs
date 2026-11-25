#!/usr/bin/env node
// A design batch: every change a designer makes until they say "open the pull request".
// It lives on one branch, design/<batch>, with one commit per contract (code, contract and
// video together), so one change can be reverted or moved to its own pull request.
//
// Usage (from the project root):
//   node batch.mjs status [--json]        contracts on this branch, their commits, overlaps,
//                                         changes outside every contract, uncommitted work,
//                                         whether the batch is closed (pushed / has a pull
//                                         request) and which contracts wait in other open PRs
//   node batch.mjs start <name>           close nothing, start a new batch: design/<name> from
//                                         an up-to-date base branch
//   node batch.mjs finish                 after the pull request is open: back to the base
//                                         branch, brought up to date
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

const contractOfPath = (projectPath) => projectPath.match(/^\.ards\/contracts\/([^/]+)\.md$/)?.[1] ?? null;

/** The repository's pull requests from the GitHub CLI, or null when gh cannot tell. */
function pullRequests() {
  try {
    const out = execFileSync("gh", ["pr", "list", "--state", "all", "--limit", "200", "--json", "number,state,headRefName,url,files"], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 30000,
    });
    return JSON.parse(out).map((pr) => ({
      number: pr.number,
      state: pr.state,
      branch: pr.headRefName,
      url: pr.url,
      contracts: [...new Set(pr.files.map((file) => contractOfPath(toProject(file.path))).filter(Boolean))],
    }));
  } catch {
    return null;
  }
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

  // A batch is closed once it went out: it has a pull request, or it was pushed. A new change
  // then starts a new batch, so contracts that already went out never ride along again.
  const prs = pullRequests();
  const own = prs?.filter((pr) => pr.branch === branch) ?? [];
  const pullRequest = own.find((pr) => pr.state === "OPEN") ?? own[0] ?? null;
  const upstream = git(root, ["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}"]);
  const onBase = branch === base;
  const closed = !onBase && Boolean(pullRequest || upstream);
  // Contracts that went out in other pull requests still open: not in the base branch yet.
  const waiting = (prs ?? [])
    .filter((pr) => pr.state === "OPEN" && pr.branch !== branch && pr.contracts.length)
    .map(({ number, branch: prBranch, url, contracts: ids }) => ({ number, branch: prBranch, url, contracts: ids }));
  const alsoWaiting = contracts.filter((contract) => waiting.some((pr) => pr.contracts.includes(contract.id))).map((contract) => contract.id);

  return {
    branch, base, onBase, mergeBase: mergeBase.slice(0, 7), commits, uncommitted, contracts, overlaps, outside, mixed, loose,
    closed, pullRequest, upstream, githubChecked: prs !== null, waiting, alsoWaiting,
  };
}

function status() {
  const batch = readBatch();
  if (asJson) return console.log(JSON.stringify({ ...batch, commits: batch.commits.map(({ short, subject }) => ({ commit: short, subject })) }, null, 2));
  const out = [];
  if (batch.onBase) out.push(`No batch: you are on ${batch.base}. A new change starts a new batch: batch.mjs start <name>.`);
  else out.push(`Batch on branch ${batch.branch} (base ${batch.base}, left it at ${batch.mergeBase}): ${batch.contracts.length} contract(s), ${batch.commits.length} commit(s).`);
  if (batch.closed)
    out.push(
      batch.pullRequest
        ? `CLOSED  this batch already went out as pull request #${batch.pullRequest.number} (${batch.pullRequest.state.toLowerCase()}, ${batch.pullRequest.url}). A new change starts a new batch (batch.mjs start <name>); only a fix the review of #${batch.pullRequest.number} asked for goes here.`
        : `CLOSED  this batch was pushed (${batch.upstream}). A new change starts a new batch (batch.mjs start <name>); only a fix for its pull request goes here.`,
    );
  if (!batch.githubChecked) out.push("WARN  could not ask GitHub about pull requests (gh missing or signed out); open pull requests are not known.");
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
  if (batch.waiting.length) {
    out.push("", `Waiting in other open pull requests (not in ${batch.base} yet; never part of this batch):`);
    for (const pr of batch.waiting) out.push(`  #${pr.number} ${pr.branch}: ${pr.contracts.join(", ")}`);
  }
  if (batch.alsoWaiting.length)
    out.push("", `WARN  this batch also changes contracts that wait in an open pull request: ${batch.alsoWaiting.join(", ")}. Merge that pull request first, or put the change there as the next version.`);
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
  if (batch.onBase) fail(`You are on ${batch.base}: there is no batch here.`);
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

const dirtyFiles = (batch) => batch.uncommitted.filter((path) => !path.startsWith(".ards/reports/") && !path.startsWith(".ards/tmp/"));
const runGit = (gitArgs) => execFileSync("git", gitArgs, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

/** Bring the local base branch up to date with origin, fast-forward only. */
function refreshBase(current) {
  if (!git(root, ["remote", "get-url", "origin"])) return "no remote";
  try {
    runGit(["fetch", "--quiet", "origin", base]);
  } catch {
    return `could not fetch origin/${base}; using the local ${base}`;
  }
  const isAncestor = (a, b) => git(root, ["merge-base", "--is-ancestor", a, b]) !== null;
  if (isAncestor(`origin/${base}`, base)) return `${base} is up to date with origin`;
  if (!isAncestor(base, `origin/${base}`)) return `local ${base} and origin/${base} have diverged; using the local ${base}`;
  try {
    if (current === base) runGit(["merge", "--ff-only", "--quiet", `origin/${base}`]);
    else runGit(["fetch", "--quiet", "origin", `${base}:${base}`]);
    return `${base} updated from origin`;
  } catch {
    return `could not update the local ${base} (is it checked out in another folder?); using it as is`;
  }
}

function start(name) {
  if (!name || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) fail("Usage: batch.mjs start <name>  (kebab-case, e.g. sidebar-polish)");
  const target = `design/${name}`;
  if (git(root, ["rev-parse", "--verify", "--quiet", `refs/heads/${target}`])) fail(`Branch ${target} already exists; pick another name.`);
  const batch = readBatch();
  const dirty = dirtyFiles(batch);
  if (dirty.length) fail(`Uncommitted changes would move into the new batch: ${dirty.join(", ")}. Save them to their batch, or stash them, first.`);
  const note = refreshBase(batch.branch);
  try {
    runGit(["switch", "--quiet", "-c", target, base]);
  } catch (error) {
    fail(`Could not create ${target}: ${(error.stderr || error.message).trim()}`);
  }
  const fresh = readBatch();
  console.log(`New batch ${target} from ${base} at ${fresh.mergeBase} (${note}). It holds no contract yet.`);
  if (fresh.waiting.length) console.log(`Not in this batch — waiting in open pull requests: ${fresh.waiting.map((pr) => `#${pr.number} (${pr.contracts.join(", ")})`).join("; ")}.`);
}

function finish() {
  const batch = readBatch();
  if (batch.onBase) return console.log(`Already on ${base}: ${refreshBase(base)}.`);
  if (!batch.closed) fail(`${batch.branch} has not gone out yet (no pull request, not pushed). Open its pull request first (/ards-pr).`);
  const dirty = dirtyFiles(batch);
  if (dirty.length) fail(`Uncommitted changes on ${batch.branch}: ${dirty.join(", ")}. Save or stash them first.`);
  try {
    runGit(["switch", "--quiet", base]);
  } catch (error) {
    fail(`Could not switch to ${base}: ${(error.stderr || error.message).trim()}`);
  }
  console.log(`Batch ${batch.branch} is out${batch.pullRequest ? ` as #${batch.pullRequest.number}` : ""}. Back on ${base}: ${refreshBase(base)}. The next change starts a new batch.`);
}

if (command === "status") status();
else if (command === "start") start(args[1]);
else if (command === "finish") finish();
else if (command === "pr-body") prBody();
else if (command === "split") split(args[1]);
else fail("Usage: batch.mjs status [--json] | start <name> | pr-body [--json] | split <id> [--apply] | finish");
