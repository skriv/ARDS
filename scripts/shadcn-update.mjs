#!/usr/bin/env node
// shadcn/ui components live in the project as source, so an "update" is per component:
// the registry may have a newer version of a component than the copy in the ui folder.
//   check   which installed components differ from the registry (`shadcn add --diff`, a dry run),
//           and whether a newer shadcn CLI / base stylesheet (`shadcn/tailwind.css`) is out
//   apply   overwrite the named components from the registry (and, with --cli, update the
//           shadcn package), refresh the skill and the rules block, and report which of the
//           project's files and contracts the change touches. Contracts are never changed here.
// A difference can also be a local edit of the component: `check` cannot tell them apart,
// so `apply` overwrites only the components the user named after seeing the diff.
// With a company design system (.ards/config.json "designSystem", see lib/shadcn.mjs) the
// registry is the design system's, pinned to a tag: `check` also reports a newer tag, and
// `apply --ds <tag|latest>` moves the pin and reinstalls the theme and every component.
// Usage: node shadcn-update.mjs check [--json] [--max-age <hours>] [--diff]
//        node shadcn-update.mjs apply <component ...> | --all  [--cli] [--json]
//        node shadcn-update.mjs apply --ds <tag|latest> [--json]
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { importsOf, parseSource } from "./lib/ast.mjs";
import { contractId, installedVersion, listContracts, loadConfig, parseContract, readJson, requireProjectRoot } from "./lib/common.mjs";
import { sourceFiles } from "./lib/ds-only.mjs";
import { DS_FILES, THEME_BASE_FILE, componentOfImport, designSystem, designSystemTags, diffTokens, installedComponents, itemAddress, readComponentsJson, shadcn, tokensOf, uiLocation } from "./lib/shadcn.mjs";

const [command = "check", ...flags] = process.argv.slice(2);
const asJson = flags.includes("--json");
const flag = (name) => (flags.includes(name) ? flags[flags.indexOf(name) + 1] : null);
const here = dirname(fileURLToPath(import.meta.url));
const root = requireProjectRoot();
const config = loadConfig(root);
const pm = config.packageManager ?? "npm";
const ui = uiLocation(root);
const cacheFile = join(root, ".ards", "tmp", "shadcn-check.json");
const ds = designSystem(root, config);
const source = ds ? `the ${ds.name} registry (${ds.registry}${ds.ref ? ` at ${ds.ref}` : ""})` : "the shadcn registry";
if (ds?.missingVars.length) {
  const message = `The ${ds.name} registry needs ${ds.missingVars.join(", ")} in the environment (a read-only GitHub token for ${ds.repo ?? "the design-system repo"}).`;
  if (asJson) console.log(JSON.stringify({ error: message, designSystem: ds }));
  else console.error(message);
  process.exit(2);
}

const newer = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split("-")[0].split(".").map(Number));
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
};

async function latestCli() {
  try {
    const response = await fetch("https://registry.npmjs.org/shadcn/latest", { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error(`registry answered ${response.status}`);
    return { latest: (await response.json()).version };
  } catch (error) {
    return { latest: null, error: error.message };
  }
}

/** Dry run of `shadcn add <names> --diff`: { name: { status: "overwrite"|"skip"|"create", diff } } per file. */
function registryDiff(names) {
  if (names.length === 0) return { files: [], error: null };
  const run = shadcn(root, pm, ["add", ...names.map((name) => itemAddress(ds, name)), "--diff"]);
  const text = `${run.stdout}\n${run.stderr}`.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "");
  if (run.status !== 0) {
    // shadcn prints "Message:" followed by the cause; fall back to the first line that names an error.
    const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
    const at = lines.indexOf("Message:");
    const cause = (at >= 0 && lines[at + 1]) || lines.find((line) => /error|not found|requires/i.test(line) && !/^Error:$/.test(line));
    return { files: [], error: cause ?? "shadcn add --diff failed" };
  }
  const files = [];
  let current = null;
  for (const line of text.split("\n")) {
    const head = line.match(/^├\s+(\S+)\s+\((overwrite|skip|create)\)/);
    if (head) {
      current = { file: head[1], status: head[2], diff: [] };
      files.push(current);
    } else if (current && /^│ │ /.test(line)) current.diff.push(line.replace(/^│ │ /, ""));
    else if (!line.startsWith("│")) current = null;
  }
  return { files, error: null };
}

export async function check(maxAgeHours) {
  if (maxAgeHours && existsSync(cacheFile)) {
    try {
      const cached = readJson(cacheFile);
      if (Date.now() - Date.parse(cached.checkedAt) < maxAgeHours * 3600e3) return { ...cached, cached: true };
    } catch {}
  }
  const installed = installedComponents(root);
  const { files, error } = registryDiff(installed);
  const componentOf = (file) => (file.startsWith(`${ui.dir}/`) ? file.slice(ui.dir.length + 1).replace(/\.(tsx|jsx|ts)$/, "") : null);
  // A diff that only adds or drops the "use client" directive (the CLI writes it regardless of
  // rsc) or blank lines is not a real difference.
  const meaningful = (item) => item.diff.some((line) => /^[+-](?![+-])/.test(line) && !/^[+-]\s*(["']use client["'];?)?\s*$/.test(line));
  const differ = files.filter((item) => item.status === "overwrite" && meaningful(item));
  const cli = installedVersion(root, "shadcn");
  const { latest } = await latestCli();
  let dsState = null;
  if (ds) {
    const { tags, error: tagError } = await designSystemTags(ds);
    dsState = { name: ds.name, registry: ds.registry, repo: ds.repo, ref: ds.ref, latest: tags[0] ?? null, error: tagError };
    dsState.update = Boolean(dsState.latest && ds.ref && dsState.latest !== ds.ref && newer(dsState.latest.slice(1), ds.ref.replace(/^v/, "")));
  }
  const result = {
    checkedAt: new Date().toISOString(),
    components: installed,
    differ: differ.map((item) => ({ component: componentOf(item.file), file: item.file, lines: item.diff.filter((line) => /^[+-](?![+-])/.test(line)).length })),
    missing: files.filter((item) => item.status === "create").map((item) => item.file),
    cli,
    cliLatest: latest,
    cliUpdate: Boolean(cli && latest && newer(latest, cli)),
    error,
    designSystem: dsState,
  };
  result.updateAvailable = result.differ.length > 0 || result.cliUpdate || Boolean(dsState?.update);
  mkdirSync(dirname(cacheFile), { recursive: true });
  writeFileSync(cacheFile, `${JSON.stringify(result, null, 2)}\n`);
  if (flags.includes("--diff")) result.diffs = Object.fromEntries(differ.map((item) => [item.file, item.diff.join("\n")]));
  return result;
}

// ---------- what the project uses ----------

function hashTree(dir) {
  const map = new Map();
  const visit = (current) => {
    for (const name of readdirSync(current)) {
      const full = join(current, name);
      if (statSync(full).isDirectory()) visit(full);
      else map.set(relative(root, full).split(sep).join("/"), createHash("sha256").update(readFileSync(full)).digest("hex"));
    }
  };
  if (existsSync(dir)) visit(dir);
  return map;
}

function snapshot() {
  const files = hashTree(join(root, ui.dir));
  const stylesheet = join(root, "node_modules", "shadcn", "dist", "tailwind.css");
  for (const candidate of [stylesheet, join(root, "node_modules", "shadcn", "tailwind.css")]) {
    if (existsSync(candidate)) files.set("shadcn/tailwind.css", createHash("sha256").update(readFileSync(candidate)).digest("hex"));
  }
  return files;
}

/** shadcn components a source file imports. */
function componentsIn(rel) {
  if (!existsSync(join(root, rel))) return new Set();
  return new Set(importsOf(parseSource(root, rel)).map((item) => componentOfImport(item.source, ui)).filter(Boolean));
}

function usedComponents() {
  const used = new Map();
  for (const rel of sourceFiles(root, config)) for (const name of componentsIn(rel)) used.set(name, (used.get(name) ?? new Set()).add(rel));
  return used;
}

/** A contract depends on every shadcn component its Scope files render, and on components it lists directly. */
function contractsByComponent() {
  const map = new Map();
  for (const file of listContracts(root)) {
    const id = contractId(file);
    for (const rel of parseContract(file).scope) {
      const direct = rel.startsWith(`${ui.dir}/`) ? [rel.slice(ui.dir.length + 1).replace(/\.(tsx|jsx)$/, "")] : [];
      for (const name of [...componentsIn(rel), ...direct]) map.set(name, [...new Set([...(map.get(name) ?? []), id])]);
    }
  }
  return map;
}

// ---------- commands ----------

if (command === "check") {
  const result = await check(Number(flag("--max-age")) || 0);
  if (asJson) console.log(JSON.stringify(result, null, 2));
  else if (result.error) {
    console.log(`Could not compare with ${source} (${result.error}).`);
    if (result.designSystem?.latest && result.designSystem.latest !== ds.ref) console.log(`The latest ${ds.name} release is ${result.designSystem.latest}: shadcn-update.mjs apply --ds ${result.designSystem.latest}`);
  }
  else {
    console.log(result.differ.length ? `${result.differ.length} of ${result.components.length} component(s) differ from ${source}: ${result.differ.map((item) => item.component).join(", ")}. See each with: shadcn add ${itemAddress(ds, "<name>")} --diff` : `All ${result.components.length} component(s) match ${source}.`);
    if (result.designSystem?.update) console.log(`${ds.name} ${result.designSystem.latest} is out; this project is pinned to ${ds.ref}. Apply with: shadcn-update.mjs apply --ds ${result.designSystem.latest}`);
    else if (result.designSystem?.error) console.log(`Could not read ${ds.name} releases (${result.designSystem.error}).`);
    if (result.cliUpdate) console.log(`shadcn ${result.cliLatest} is available; this project has ${result.cli}.`);
    if (result.updateAvailable) console.log("Apply with /ards-update (shadcn-update.mjs apply <component …> [--cli]).");
  }
  process.exit(result.updateAvailable || result.error ? 1 : 0);
}

/** `apply --ds <tag|latest>`: move the design-system pin, reinstall everything from it, re-record the theme baseline. */
async function applyDesignSystem(target) {
  if (!ds) {
    console.error("This project has no design system (designSystem in .ards/config.json and its registry in components.json).");
    process.exit(2);
  }
  let tag = target;
  if (!tag || tag === "latest") {
    const { tags, error } = await designSystemTags(ds);
    if (!tags[0]) {
      console.error(`Could not read ${ds.name} releases (${error ?? "no vX.Y.Z tags"}).`);
      process.exit(2);
    }
    tag = tags[0];
  }
  if (!/^v\d+\.\d+\.\d+$/.test(tag)) {
    console.error(`"${tag}" is not a release tag (vX.Y.Z).`);
    process.exit(2);
  }
  const componentsFile = join(root, "components.json");
  const components = readComponentsJson(root);
  const entry = components.registries[ds.registry];
  components.registries[ds.registry] = { ...(typeof entry === "string" ? { url: entry } : entry), params: { ...(entry.params ?? {}), ref: tag } };
  const baseFile = join(root, THEME_BASE_FILE);
  const tokensBefore = existsSync(baseFile) ? readJson(baseFile).tokens : {};
  const before = snapshot();
  writeFileSync(componentsFile, `${JSON.stringify(components, null, 2)}\n`);

  const run = shadcn(root, pm, ["add", itemAddress(ds, "all"), "--overwrite", "-y"]);
  if (run.status !== 0) {
    writeFileSync(componentsFile, `${JSON.stringify({ ...components, registries: { ...components.registries, [ds.registry]: entry } }, null, 2)}\n`);
    console.error(`shadcn add ${itemAddress(ds, "all")} failed; the pin stays at ${ds.ref}.\n${run.stderr}`);
    process.exit(2);
  }
  // Files the design system installed (components, hooks, libs): the project never edits them,
  // so the design-system-only check skips them as it skips the ui folder.
  const installedFiles = [...new Set([...`${run.stdout}\n${run.stderr}`.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "").matchAll(/^\s+- (\S+\.(?:tsx|ts|jsx|js))\s*$/gm)].map((m) => m[1]))].sort();
  writeFileSync(join(root, DS_FILES), `${JSON.stringify({ name: ds.name, registry: ds.registry, ref: tag, files: installedFiles }, null, 2)}\n`);
  // The design system's theme is now the project's baseline; the rules block names the new tag.
  spawnSync(process.execPath, [join(here, "shadcn-kit.mjs"), "setup", "--rebase-theme", "--json"], { cwd: root, encoding: "utf8" });
  const tokensAfter = tokensOf(readFileSync(join(root, config.mainCss), "utf8"));
  const tokenChanges = diffTokens(tokensBefore, tokensAfter);
  const after = snapshot();
  const changedComponents = [...new Set([...after.keys(), ...before.keys()])]
    .filter((path) => before.get(path) !== after.get(path) && path.startsWith(`${ui.dir}/`))
    .map((path) => path.slice(ui.dir.length + 1).replace(/\.(tsx|jsx|ts)$/, ""))
    .sort();
  const recheck = tokenChanges.length ? listContracts(root).map(contractId).sort() : [...new Set(changedComponents.flatMap((name) => contractsByComponent().get(name) ?? []))].sort();

  const lines = [`# ${ds.name}: ${ds.ref ?? "—"} → ${tag}`, ""];
  lines.push(
    `${changedComponents.length} component(s) changed or added: ${changedComponents.join(", ") || "none"}. ${tokenChanges.length} theme token(s) changed.`,
    "",
    recheck.length ? `Contracts to re-check: ${recheck.map((id) => `\`${id}\``).join(", ")}.` : "No contract is touched by this update.",
  );
  if (tokenChanges.length) {
    lines.push("", "## Theme tokens", "", "| Selector | Token | Was | Now |", "| --- | --- | --- | --- |");
    for (const change of tokenChanges) lines.push(`| \`${change.selector}\` | \`${change.token}\` | ${change.from ?? "—"} | ${change.to ?? "—"} |`);
  }
  const report = { designSystem: ds.name, from: ds.ref, to: tag, changedComponents, tokenChanges, recheckContracts: recheck };
  const reportFile = join(root, ".ards", "reports", "shadcn-update.md");
  mkdirSync(dirname(reportFile), { recursive: true });
  writeFileSync(reportFile, `${lines.join("\n")}\n`);
  writeFileSync(reportFile.replace(/\.md$/, ".json"), `${JSON.stringify(report, null, 2)}\n`);
  try {
    writeFileSync(cacheFile, "");
  } catch {}
  if (asJson) console.log(JSON.stringify(report, null, 2));
  else {
    console.log(lines.slice(0, 5).join("\n"));
    console.log("\nFull report: .ards/reports/shadcn-update.md");
    console.log("Next: build the project, then review.mjs and walk the contracts to re-check.");
  }
  process.exit(0);
}

if (command === "apply" && flags.includes("--ds")) await applyDesignSystem(flag("--ds"));

if (command === "apply") {
  const installed = installedComponents(root);
  const names = flags.includes("--all") ? installed : flags.filter((arg) => !arg.startsWith("--") && arg !== flag("--max-age"));
  const unknown = names.filter((name) => !installed.includes(name));
  if (unknown.length) {
    console.error(`Not installed in ${ui.dir}/: ${unknown.join(", ")}. Add new components with \`shadcn add ${itemAddress(ds, "<name>")}\` in /ards-design.`);
    process.exit(2);
  }
  if (names.length === 0 && !flags.includes("--cli")) {
    console.error("Name the components to update (see shadcn-update.mjs check), or pass --all / --cli.");
    process.exit(2);
  }

  const before = snapshot();
  const cliBefore = installedVersion(root, "shadcn");
  if (flags.includes("--cli")) {
    const add = spawnSync(pm, [pm === "npm" ? "install" : "add", pm === "npm" ? "--save-dev" : "-D", "shadcn@latest"], { cwd: root, stdio: asJson ? "ignore" : "inherit" });
    if (add.status !== 0) {
      console.error("Could not update the shadcn package.");
      process.exit(2);
    }
  }
  if (names.length) {
    const run = shadcn(root, pm, ["add", ...names.map((name) => itemAddress(ds, name)), "--overwrite", "-y"], { inherit: !asJson });
    if (run.status !== 0) {
      console.error(`shadcn add --overwrite failed.\n${run.stderr}`);
      process.exit(2);
    }
  }
  // Refresh the skill and the rules block to match the new CLI.
  spawnSync(process.execPath, [join(here, "shadcn-kit.mjs"), "setup", "--json"], { cwd: root, encoding: "utf8" });
  const after = snapshot();

  const changed = [...new Set([...after.keys(), ...before.keys()])].filter((path) => before.get(path) !== after.get(path)).sort();
  const stylesheetChanged = changed.includes("shadcn/tailwind.css");
  const changedComponents = changed.filter((path) => path.startsWith(`${ui.dir}/`)).map((path) => path.slice(ui.dir.length + 1).replace(/\.(tsx|jsx|ts)$/, ""));
  const used = usedComponents();
  const contracts = contractsByComponent();
  const affected = changedComponents.map((name) => ({ component: name, files: [...(used.get(name) ?? [])].sort(), contracts: contracts.get(name) ?? [] }));
  const allContracts = listContracts(root).map(contractId).sort();
  const recheck = stylesheetChanged ? allContracts : [...new Set(affected.flatMap((item) => item.contracts))].sort();
  const cliAfter = installedVersion(root, "shadcn");

  const report = { components: names, changed, changedComponents, affected, stylesheetChanged, cli: { from: cliBefore, to: cliAfter }, recheckContracts: recheck };
  const lines = [`# shadcn/ui update`, ""];
  lines.push(
    `${changedComponents.length} component(s) changed: ${changedComponents.join(", ") || "none"}.${cliBefore !== cliAfter ? ` The shadcn package went from ${cliBefore} to ${cliAfter}.` : ""}${stylesheetChanged ? " The base stylesheet shadcn/tailwind.css changed, which can move any component." : ""}`,
    "",
    recheck.length ? `Contracts to re-check: ${recheck.map((id) => `\`${id}\``).join(", ")}.` : "No contract is touched by this update.",
  );
  if (affected.length) {
    lines.push("", "## Changed components", "", "| Component | Used in | Contracts |", "| --- | --- | --- |");
    for (const item of affected) lines.push(`| ${item.component} | ${item.files.join(", ") || "—"} | ${item.contracts.join(", ") || "—"} |`);
  }
  lines.push("", "Review the code change with `git diff` before committing: local edits of these components were replaced by the registry version.");

  const reportFile = join(root, ".ards", "reports", "shadcn-update.md");
  mkdirSync(dirname(reportFile), { recursive: true });
  writeFileSync(reportFile, `${lines.join("\n")}\n`);
  writeFileSync(reportFile.replace(/\.md$/, ".json"), `${JSON.stringify(report, null, 2)}\n`);
  try {
    writeFileSync(cacheFile, ""); // the next check starts fresh
  } catch {}

  if (asJson) console.log(JSON.stringify(report, null, 2));
  else {
    console.log(lines.slice(0, 4).join("\n"));
    console.log("\nFull report: .ards/reports/shadcn-update.md");
    console.log("Next: build the project, then review.mjs and walk the contracts to re-check.");
  }
  process.exit(0);
}

console.error("Usage: shadcn-update.mjs check [--diff] | apply <component …> | --all [--cli]");
process.exit(2);
