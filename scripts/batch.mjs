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
//   node batch.mjs start <name>           start a new batch design/<name> on top of your newest
//                                         open batch (stacked), or of an up-to-date base branch:
//                                         the app keeps showing every change, the new batch
//                                         holds only the new ones
//   node batch.mjs finish                 after the pull request is open: stay on this branch
//                                         (the app shows everything); the next start stacks here
//   node batch.mjs sync [--apply]         after a parent batch's pull request is merged: merge
//                                         the base branch in, re-parent, retarget the pull request
//   node batch.mjs pr-body [--json]       the pull request title and description, written to
//                                         .ards/reports/pr-body.md
//   node batch.mjs split <id> [--apply]   move one contract to its own branch design/<id>
//                                         (cherry-pick its commits) and revert them here;
//                                         without --apply, only print the plan
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { batchParent, changedContracts, contractId, git, loadConfig, parseContract, requireProjectRoot } from "./lib/common.mjs";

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
    const out = execFileSync("gh", ["pr", "list", "--state", "all", "--limit", "200", "--json", "number,state,headRefName,baseRefName,url,files,author,createdAt"], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 30000,
    });
    return JSON.parse(out).map((pr) => ({
      number: pr.number,
      state: pr.state,
      branch: pr.headRefName,
      base: pr.baseRefName,
      author: pr.author?.login ?? null,
      createdAt: pr.createdAt,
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
  const parent = batchParent(root, base, branch);
  const mergeBase = git(root, ["merge-base", "HEAD", parent.ref]);
  if (!mergeBase) fail(`Cannot find where this branch left ${parent.ref}.`);
  const commits = lines(git(root, ["log", "--reverse", "--no-merges", "--format=%H%x09%h%x09%s", `${mergeBase}..HEAD`])).map((row) => {
    const [sha, short, subject] = row.split("\t");
    const files = lines(git(root, ["diff-tree", "--no-commit-id", "--name-only", "-r", sha])).map(toProject).filter(inProject);
    return { sha, short, subject, files };
  });
  const uncommitted = lines(git(root, ["-c", "status.relativePaths=false", "status", "--porcelain", "--untracked-files=all", "--", "."]))
    .map((row) => toProject(row.slice(3).replace(/^.* -> /, "")))
    .filter(inProject);

  const contracts = changedContracts(root, parent.ref, { fallback: false }).map((file) => {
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
  // The chain of parent batches this one is stacked on: their changes are in this branch, so
  // they show in the app, but they are not part of this batch.
  const chain = [];
  for (let at = branch, guard = 0; at && guard < 50; guard++) {
    const up = git(root, ["config", "--get", `branch.${at}.ardsParent`]);
    if (!up || chain.includes(up)) break;
    chain.push(up);
    at = up;
  }
  const prOf = (name) => (prs ?? []).filter((pr) => pr.branch === name).sort((a, b) => (a.state === "OPEN" ? -1 : 1) - (b.state === "OPEN" ? -1 : 1))[0] ?? null;
  const parentPr = parent.branch ? prOf(parent.branch) : null;
  // The parent's pull request was merged: time to sync. Only GitHub can say so; a missing
  // branch alone proves nothing (a squash or a closed pull request leaves its contracts out
  // of the base branch, and syncing then would pull them into this batch).
  const parentDone = Boolean(parent.branch) && parentPr?.state === "MERGED";
  const parentClosed = Boolean(parent.branch) && parentPr?.state === "CLOSED";
  const openPrs = (prs ?? []).filter((pr) => pr.state === "OPEN" && pr.branch !== branch && pr.contracts.length);
  const pick = ({ number, branch: prBranch, url, contracts: ids }) => ({ number, branch: prBranch, url, contracts: ids });
  const inherited = openPrs.filter((pr) => chain.includes(pr.branch)).map(pick);
  // Other open pull requests: not in the base branch and not in this chain, so not in the app.
  const waiting = openPrs.filter((pr) => !chain.includes(pr.branch)).map(pick);
  const alsoWaiting = contracts.filter((contract) => [...inherited, ...waiting].some((pr) => pr.contracts.includes(contract.id))).map((contract) => contract.id);
  // Where this batch's pull request goes: the parent batch while its pull request is open.
  const prBase = parent.branch && parent.live && parentPr?.state === "OPEN" ? parent.branch : base;

  return {
    branch, base, onBase, parent: { ...parent, pr: parentPr ? { number: parentPr.number, state: parentPr.state, url: parentPr.url } : null }, chain, parentDone, parentClosed, prBase,
    mergeBase: mergeBase.slice(0, 7), commits, uncommitted, contracts, overlaps, outside, mixed, loose,
    closed, pullRequest, upstream, githubChecked: prs !== null, inherited, waiting, alsoWaiting,
  };
}

function status() {
  const batch = readBatch();
  if (asJson) return console.log(JSON.stringify({ ...batch, commits: batch.commits.map(({ short, subject }) => ({ commit: short, subject })) }, null, 2));
  const out = [];
  if (batch.onBase) out.push(`No batch: you are on ${batch.base}. A new change starts a new batch: batch.mjs start <name>.`);
  else
    out.push(
      `Batch on branch ${batch.branch} (${batch.parent.branch ? `stacked on ${batch.parent.branch}${batch.parent.pr ? ` — PR #${batch.parent.pr.number}, ${batch.parent.pr.state.toLowerCase()}` : ""}` : `from ${batch.base}`}, left it at ${batch.mergeBase}): ${batch.contracts.length} contract(s), ${batch.commits.length} commit(s).`,
    );
  if (batch.parentDone)
    out.push(`SYNC  the parent batch ${batch.parent.branch} (PR #${batch.parent.pr.number}) was merged: run batch.mjs sync to bring ${batch.base} in and re-parent this batch.`);
  if (batch.parentClosed)
    out.push(`WARN  the parent batch ${batch.parent.branch} (PR #${batch.parent.pr.number}) was closed without merging. Its changes are still in this branch and in the app; ask the designer whether to revert them here or reopen that pull request.`);
  if (batch.parent.branch && !batch.parent.live && !batch.parent.pr)
    out.push(`WARN  the parent branch ${batch.parent.branch} is gone and GitHub could not tell what happened to its pull request; measured from the recorded ${batch.parent.sha?.slice(0, 7)}.`);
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
  if (batch.inherited.length) {
    out.push("", "Inherited from open pull requests (visible in the app, not part of this batch):");
    for (const pr of batch.inherited) out.push(`  #${pr.number} ${pr.branch}: ${pr.contracts.join(", ")}`);
  }
  if (batch.waiting.length) {
    out.push("", `Other open pull requests (not in ${batch.base} and not in this chain, so not in the app; never part of this batch):`);
    for (const pr of batch.waiting) out.push(`  #${pr.number} ${pr.branch}: ${pr.contracts.join(", ")}`);
  }
  if (batch.alsoWaiting.length)
    out.push("", `WARN  this batch also changes contracts that are in an open pull request: ${batch.alsoWaiting.join(", ")}. Put the change into that pull request as the next version, or wait until it is merged.`);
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
  const stackedOn = batch.prBase !== batch.base && batch.parent.pr ? batch.parent.pr : null;
  if (stackedOn) md.push(`> Stacked on #${stackedOn.number} (\`${batch.prBase}\`): merge #${stackedOn.number} first. This pull request shows only the changes below.`, "");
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
  if (asJson) console.log(JSON.stringify({ title, body, base: batch.prBase, file: ".ards/reports/pr-body.md", contracts: contracts.map((contract) => contract.id) }, null, 2));
  else console.log(`${title}\n(into ${batch.prBase})\n\n${body}\nSaved to .ards/reports/pr-body.md`);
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
    `  1. new branch ${target} from ${batch.parent.branch ?? batch.base}, cherry-pick ${own.map((commit) => commit.short).join(", ")}`,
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
    run(["switch", "-c", target, batch.parent.ref]);
    if (batch.parent.branch) {
      run(["config", `branch.${target}.ardsParent`, batch.parent.branch]);
      if (batch.parent.sha) run(["config", `branch.${target}.ardsParentSha`, batch.parent.sha]);
    }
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

const exists = (ref) => git(root, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]) !== null;
const isAncestor = (a, b) => git(root, ["merge-base", "--is-ancestor", a, b]) !== null;

/** Fetch from origin quietly; false without a remote or a network. */
function fetchOrigin(refs) {
  if (!git(root, ["remote", "get-url", "origin"])) return false;
  try {
    runGit(["fetch", "--quiet", "origin", ...refs]);
    return true;
  } catch {
    return false;
  }
}

/** The newer of a local branch and its origin copy (the one that contains the other). */
function freshest(name) {
  const local = exists(`refs/heads/${name}`) ? name : null;
  const remote = exists(`refs/remotes/origin/${name}`) ? `origin/${name}` : null;
  if (local && remote) return isAncestor(local, remote) && !isAncestor(remote, local) ? remote : local;
  return local ?? remote;
}

function githubUser() {
  try {
    return execFileSync("gh", ["api", "user", "--jq", ".login"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 15000 }).trim() || null;
  } catch {
    return null;
  }
}

/** Your newest open design pull request: the batch the next one stacks on. */
function chainTip(prs) {
  const me = githubUser();
  return (prs ?? []).filter((pr) => pr.state === "OPEN" && pr.branch.startsWith("design/") && (!me || pr.author === me)).sort((a, b) => b.number - a.number)[0] ?? null;
}

function start(name) {
  if (!name || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) fail("Usage: batch.mjs start <name>  (kebab-case, e.g. sidebar-polish)");
  const target = `design/${name}`;
  if (exists(`refs/heads/${target}`)) fail(`Branch ${target} already exists; pick another name.`);
  const batch = readBatch();
  const dirty = dirtyFiles(batch);
  if (dirty.length) fail(`Uncommitted changes would move into the new batch: ${dirty.join(", ")}. Save them to their batch, or stash them, first.`);
  const prs = pullRequests();
  if (prs === null) console.log("WARN  could not ask GitHub about open pull requests (gh missing or signed out); starting from the base branch.");
  const tip = chainTip(prs);
  fetchOrigin(tip ? [base, tip.branch] : [base]);
  const from = tip ? freshest(tip.branch) : freshest(base);
  if (!from) fail(`Cannot find ${tip ? tip.branch : base} locally or on origin.`);
  const sha = git(root, ["rev-parse", from]);
  try {
    // --no-track: a new batch has not gone out, so it must not look pushed.
    runGit(["switch", "--quiet", "--no-track", "-c", target, from]);
    if (tip) {
      runGit(["config", `branch.${target}.ardsParent`, tip.branch]);
      runGit(["config", `branch.${target}.ardsParentSha`, sha]);
    }
  } catch (error) {
    fail(`Could not create ${target}: ${(error.stderr || error.message).trim()}`);
  }
  const fresh = readBatch();
  console.log(
    tip
      ? `New batch ${target}, stacked on ${tip.branch} (PR #${tip.number}) at ${sha.slice(0, 7)}. Every change so far stays visible in the app; this batch holds only the new ones.`
      : `New batch ${target} from ${from} at ${sha.slice(0, 7)}. It holds no contract yet.`,
  );
  if (fresh.inherited.length) console.log(`Inherited, not part of this batch: ${fresh.inherited.map((pr) => `#${pr.number} (${pr.contracts.join(", ")})`).join("; ")}.`);
  if (fresh.waiting.length) console.log(`Not in the app (other open pull requests, not in this chain): ${fresh.waiting.map((pr) => `#${pr.number} (${pr.contracts.join(", ")})`).join("; ")}.`);
}

function finish() {
  const batch = readBatch();
  if (batch.onBase) return console.log(`You are on ${base}; there is no batch to finish.`);
  if (!batch.closed) fail(`${batch.branch} has not gone out yet (no pull request, not pushed). Open its pull request first (/ards-pr).`);
  const dirty = dirtyFiles(batch);
  if (dirty.length) fail(`Uncommitted changes on ${batch.branch}: ${dirty.join(", ")}. Save or stash them first.`);
  console.log(
    `Batch ${batch.branch} is out${batch.pullRequest ? ` as #${batch.pullRequest.number}` : ""} and closed. You stay on it, so the app shows every change, this pull request included. The next change starts a new batch stacked on it (batch.mjs start <name>).`,
  );
}

function sync() {
  const batch = readBatch();
  if (!batch.parent.branch) return console.log(`${batch.branch} is not stacked on another batch; nothing to sync.`);
  if (!batch.githubChecked) fail("Cannot ask GitHub whether the parent pull request was merged (gh missing or signed out); not syncing.");
  if (batch.parentClosed) fail(`The parent pull request #${batch.parent.pr.number} was closed without merging: its changes are not in ${base}. Syncing would make them part of this batch. Ask the designer: revert them here, or reopen #${batch.parent.pr.number}.`);
  if (!batch.parentDone) return console.log(`The parent batch ${batch.parent.branch}${batch.parent.pr ? ` (PR #${batch.parent.pr.number}, ${batch.parent.pr.state.toLowerCase()})` : ""} is not merged yet; nothing to sync.`);
  const prs = pullRequests();
  const grand = git(root, ["config", "--get", `branch.${batch.parent.branch}.ardsParent`]);
  const grandOpen = grand && (prs ?? []).some((pr) => pr.branch === grand && pr.state === "OPEN");
  const target = grandOpen ? grand : base;
  const retarget = batch.pullRequest?.state === "OPEN" && batch.pullRequest.base === batch.parent.branch;
  const plan = [
    `The parent batch ${batch.parent.branch} (PR #${batch.parent.pr.number}) was merged. Sync ${batch.branch}:`,
    `  1. merge ${target} into ${batch.branch} (a merge commit; history is kept)`,
    `  2. ${grandOpen ? `stack it on ${grand} instead` : `measure it from ${base} from now on`}`,
  ];
  if (retarget) plan.push(`  3. retarget PR #${batch.pullRequest.number} from ${batch.parent.branch} to ${target}`);
  if (!args.includes("--apply")) {
    console.log(`${plan.join("\n")}\n\nRun again with --apply to do it.`);
    return;
  }
  const dirty = dirtyFiles(batch);
  if (dirty.length) fail(`Commit or stash the uncommitted changes first: ${dirty.join(", ")}`);
  fetchOrigin([target]);
  const from = freshest(target);
  if (!from) fail(`Cannot find ${target} locally or on origin.`);
  try {
    runGit(["merge", "--no-edit", from]);
  } catch (error) {
    fail(`Stopped: ${(error.stderr || error.message).trim()}\nResolve the conflicts and commit, or git merge --abort.`, 1);
  }
  if (grandOpen) {
    runGit(["config", `branch.${batch.branch}.ardsParent`, grand]);
    runGit(["config", `branch.${batch.branch}.ardsParentSha`, git(root, ["rev-parse", from])]);
  } else {
    git(root, ["config", "--unset", `branch.${batch.branch}.ardsParent`]);
    git(root, ["config", "--unset", `branch.${batch.branch}.ardsParentSha`]);
  }
  if (retarget) {
    try {
      execFileSync("gh", ["pr", "edit", String(batch.pullRequest.number), "--base", target], { cwd: root, stdio: ["ignore", "pipe", "pipe"] });
    } catch (error) {
      console.error(`Could not retarget PR #${batch.pullRequest.number}: ${(error.stderr || error.message).toString().trim()}`);
    }
  }
  console.log(`${plan.join("\n")}\n\nDone.${batch.pullRequest ? " Push the branch so the pull request updates." : ""}`);
}

if (command === "status") status();
else if (command === "start") start(args[1]);
else if (command === "finish") finish();
else if (command === "sync") sync();
else if (command === "pr-body") prBody();
else if (command === "split") split(args[1]);
else fail("Usage: batch.mjs status [--json] | start <name> | pr-body [--json] | split <id> [--apply] | finish | sync [--apply]");
