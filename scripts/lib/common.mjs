// Shared helpers for the ARDS scripts. No dependencies beyond Node 22.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const PLUGIN_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

/** Walk up from `start` to the folder that holds `.ards/config.json`. */
export function findProjectRoot(start = process.cwd()) {
  let dir = resolve(start);
  for (;;) {
    if (existsSync(join(dir, ".ards", "config.json"))) return dir;
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

export function requireProjectRoot(start) {
  const root = findProjectRoot(start);
  if (!root) {
    console.error("ARDS is not connected to this project (no .ards/config.json). Run /ards-init first.");
    process.exit(2);
  }
  return root;
}

export const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));

export function loadConfig(root) {
  return readJson(join(root, ".ards", "config.json"));
}

/** The local, uncommitted role file: { "role": "designer" | "developer" }. */
export function loadRole(root) {
  const file = join(root, ".ards", "local.json");
  if (!existsSync(file)) return "developer";
  try {
    return readJson(file).role === "designer" ? "designer" : "developer";
  } catch {
    return "developer";
  }
}

/** The version of a package installed in the project, or null. */
export function installedVersion(root, name) {
  try {
    return readJson(join(root, "node_modules", name, "package.json")).version;
  } catch {
    return null;
  }
}

/** Contracts: one Markdown file per flow, .ards/contracts/<id>.md; a pull request may carry several. */
export function listContracts(root) {
  const dir = join(root, ".ards", "contracts");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith(".md"))
    .sort()
    .map((name) => join(dir, name));
}

export const contractId = (file) => file.split(sep).pop().replace(/\.md$/, "");

/** Contracts to work on: the ids given on the command line, or all of them. */
export function selectContracts(root, ids = []) {
  if (ids.length === 0) return listContracts(root);
  return ids.map((id) => {
    const file = join(root, ".ards", "contracts", `${id}.md`);
    if (!existsSync(file)) {
      console.error(`No contract with id "${id}" in .ards/contracts/`);
      process.exit(2);
    }
    return file;
  });
}

/**
 * Contracts this branch adds or changes compared with its base (committed, staged,
 * unstaged or new). Falls back to every contract when git cannot tell or nothing changed,
 * unless `fallback` is false.
 */
export function changedContracts(root, base = "main", { fallback = true } = {}) {
  const all = listContracts(root);
  const top = git(root, ["rev-parse", "--show-toplevel"]);
  if (!top) return fallback ? all : [];
  const mergeBase = git(root, ["merge-base", "HEAD", base]);
  const changed = new Set(
    [
      ...(mergeBase ? (git(root, ["diff", "--name-only", mergeBase]) ?? "").split("\n") : []),
      ...(git(root, ["ls-files", "--others", "--exclude-standard"]) ?? "").split("\n").map((rel) => relative(top, join(root, rel))),
    ]
      .filter(Boolean)
      .map((rel) => resolve(top, rel)),
  );
  const picked = all.filter((file) => changed.has(resolve(file)));
  return picked.length || !fallback ? picked : all;
}

/**
 * Reads a contract. Returns its name, version, intro, sections, the files in its
 * scope and its scenarios ({ id, action, expected, line }).
 */
export function parseContract(file) {
  const lines = readFileSync(file, "utf8").split("\n");
  const heading = lines.find((line) => line.startsWith("# ")) ?? "";
  const title = heading.match(/^# (.+?) (?:behavior )?contract · v(\d+)\s*$/);
  const sections = {};
  let current = "";
  lines.forEach((line, index) => {
    const match = line.match(/^## (.+?)\s*$/);
    if (match) current = match[1];
    else (sections[current] ??= []).push({ text: line, line: index + 1 });
  });
  const intro = (sections[""] ?? []).map((entry) => entry.text).filter((text) => text && !text.startsWith("# ")).join(" ").trim();
  const scope = (sections.Scope ?? []).flatMap((entry) => [...entry.text.matchAll(/^\s*[-*]\s+`([^`]+)`/g)].map((match) => match[1]));
  const rows = (sections["Acceptance scenarios"] ?? []).filter((entry) => entry.text.trim().startsWith("|"));
  const cells = (text) => text.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((cell) => cell.trim());
  const header = rows[0] ? cells(rows[0].text) : [];
  const scenarios = rows.slice(2).map((entry) => {
    const [id = "", action = "", expected = "", ...extra] = cells(entry.text);
    return { id, action, expected, extra: extra.length, line: entry.line };
  });
  return {
    heading,
    name: title?.[1] ?? null,
    version: title ? Number(title[2]) : null,
    intro,
    sections: Object.keys(sections).filter(Boolean),
    sectionText: (name) => (sections[name] ?? []).map((entry) => entry.text).join("\n").trim(),
    scope,
    header,
    scenarios,
  };
}

export function git(root, args) {
  try {
    return execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null;
  }
}

/**
 * What a design batch is measured against. A batch stacked on an earlier, still open batch
 * (`batch.mjs start` records it in git config as branch.<name>.ardsParent / ardsParentSha) is
 * measured against that parent, so the parent's contracts are visible in the app but never
 * part of this batch. When the parent branch is gone (merged and deleted), the recorded sha
 * keeps that true. A branch with no record is measured against the base branch.
 */
export function batchParent(root, base = "main", branch = git(root, ["rev-parse", "--abbrev-ref", "HEAD"])) {
  const parentBranch = branch ? git(root, ["config", "--get", `branch.${branch}.ardsParent`]) : null;
  const parentSha = branch ? git(root, ["config", "--get", `branch.${branch}.ardsParentSha`]) : null;
  const exists = (ref) => git(root, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]) !== null;
  if (parentBranch) {
    if (exists(`refs/heads/${parentBranch}`)) return { ref: parentBranch, branch: parentBranch, sha: parentSha, live: true };
    if (exists(`refs/remotes/origin/${parentBranch}`)) return { ref: `origin/${parentBranch}`, branch: parentBranch, sha: parentSha, live: true };
    if (parentSha && exists(parentSha)) return { ref: parentSha, branch: parentBranch, sha: parentSha, live: false };
  }
  return { ref: exists(`refs/heads/${base}`) ? base : `origin/${base}`, branch: null, sha: null, live: false };
}

function globToRegExp(glob) {
  let out = "";
  for (let i = 0; i < glob.length; i++) {
    const ch = glob[i];
    if (ch === "*") {
      if (glob[i + 1] === "*") {
        out += ".*";
        i++;
        if (glob[i + 1] === "/") i++;
      } else {
        out += "[^/]*";
      }
    } else {
      out += /[.+^${}()|[\]\\?]/.test(ch) ? `\\${ch}` : ch;
    }
  }
  return new RegExp(`^${out}$`);
}

export function matchesAny(relPath, globs) {
  const normal = relPath.split(sep).join("/");
  return globs.some((glob) => globToRegExp(glob).test(normal));
}

const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "build", ".next", ".ards"]);

/** Every project file (relative path) for which `keep` returns true. */
export function walkFiles(root, keep) {
  const found = [];
  const visit = (dir) => {
    for (const name of readdirSync(dir)) {
      if (SKIP_DIRS.has(name)) continue;
      const full = join(dir, name);
      const rel = relative(root, full).split(sep).join("/");
      if (statSync(full).isDirectory()) visit(full);
      else if (keep(rel)) found.push(rel);
    }
  };
  visit(root);
  return found.sort();
}

/** Print check results and return true when none failed. */
export function report(title, checks, asJson) {
  const failed = checks.filter((check) => check.status === "fail");
  if (!asJson) {
    console.log(`\n${title}`);
    const mark = { pass: "PASS", fail: "FAIL", warn: "WARN", skip: "SKIP" };
    for (const check of checks) {
      const where = check.file ? ` (${check.file}${check.line ? `:${check.line}` : ""})` : "";
      console.log(`  ${mark[check.status]}  ${check.id} — ${check.message}${where}`);
    }
  }
  return failed.length === 0;
}
