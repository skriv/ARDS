#!/usr/bin/env node
// Project-wide checks without running the app. The behaviour itself is checked by walking
// the contract's scenarios in the browser (/ards-code-review).
//   Design system only   every control in the source comes from the project's shadcn/ui components
//   shadcn not restyled  no CSS outside the theme restyles a component; edited components are in a contract
//   Theme                the standard tokens are unchanged; a custom theme is connected as configured
//   Sample data          after wiring, no source file still imports <Name>.sample.ts
//   Contracts            contracts are changed only by designers
// Usage: node static-check.mjs [--phase design|review] [--json]
//   design: the designer has just built the change; sample data is expected.
//   review: the developer has wired the logic; sample data must be gone.
import { existsSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { importsOf, parseSource } from "./lib/ast.mjs";
import { checkDesignSystemOnly } from "./lib/ds-only.mjs";
import { git, listContracts, loadConfig, loadRole, matchesAny, parseContract, readJson, report, requireProjectRoot, walkFiles } from "./lib/common.mjs";
import { DEFAULT_THEME, THEME_BASE_FILE, diffTokens, tokensOf, uiLocation } from "./lib/shadcn.mjs";

const args = process.argv.slice(2);
const asJson = args.includes("--json");
const phaseArg = args.indexOf("--phase");
const phase = phaseArg >= 0 ? args[phaseArg + 1] : "review";

const root = requireProjectRoot();
const config = loadConfig(root);
const role = loadRole(root);
const sourceGlobs = config.sourceGlobs ?? ["src/**/*.tsx", "src/**/*.jsx"];

// ---------- shadcn components are restyled only in the theme or in their own source ----------

function checkUiNotRestyled() {
  const ui = uiLocation(root);
  const checks = [];
  // CSS that targets a component by its data-slot outside the theme files restyles it behind
  // the design system's back. Component variants belong in the component (src/components/ui/),
  // colours in the theme.
  for (const rel of walkFiles(root, (file) => file.endsWith(".css") && !matchesAny(file, config.themePaths ?? []) && !file.startsWith(`${ui.dir}/`))) {
    const css = readFileSync(join(root, rel), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const match = css.match(/\[data-slot=["']?([\w-]+)/);
    if (match) checks.push({ id: "ui-not-restyled", status: "fail", message: `[data-slot=${match[1]}] is restyled outside the theme files; change colours in the theme and variants in ${ui.dir}/`, file: rel });
  }
  // Editing a shadcn component is allowed, but it is a design change: it belongs in a contract's Scope.
  const base = git(root, ["merge-base", "HEAD", config.baseBranch ?? "main"]);
  // Only edits of components that already existed: a component new on this branch came from `shadcn add`.
  const changed = (base ? (git(root, ["diff", "--name-status", "--relative", base, "--", ui.dir]) ?? "").split("\n") : [])
    .map((line) => line.split("\t"))
    .filter(([status]) => status === "M")
    .map(([, rel]) => rel);
  const inScope = new Set(listContracts(root).flatMap((file) => parseContract(file).scope));
  for (const rel of [...new Set(changed)].sort()) {
    if (!inScope.has(rel)) checks.push({ id: "ui-not-restyled", status: "warn", message: "a shadcn component changed on this branch but no contract lists it in ## Scope", file: rel });
  }
  if (checks.length === 0) checks.push({ id: "ui-not-restyled", status: "pass", message: "no shadcn component is restyled outside the theme files" });
  return checks;
}

// ---------- Theme ----------

function checkTheme() {
  const checks = [];
  const add = (ok, message, file) => checks.push({ id: "theme-active", status: ok ? "pass" : "fail", message, ...(ok || !file ? {} : { file }) });
  // The standard theme is the tokens shadcn init wrote into the main CSS, recorded in
  // .ards/theme.base.json. They never change in place: a custom theme is a separate folder,
  // src/themes/<name>/, connected by one import.
  const themeName = config.theme ?? DEFAULT_THEME;
  const mainCssText = config.mainCss && existsSync(join(root, config.mainCss)) ? readFileSync(join(root, config.mainCss), "utf8") : "";
  const imported = [...mainCssText.matchAll(/@import\s+["'][^"']*themes\/([^"'/]+)\/index\.css["']/g)].map((match) => match[1]);
  if (!existsSync(join(root, THEME_BASE_FILE))) {
    checks.push({ id: "theme-active", status: "warn", message: `no ${THEME_BASE_FILE}; run shadcn-kit.mjs setup to record the standard theme` });
  } else {
    const changes = diffTokens(readJson(join(root, THEME_BASE_FILE)).tokens, tokensOf(mainCssText));
    if (changes.length) {
      const list = changes.slice(0, 5).map((item) => `${item.token} in ${item.selector}`).join(", ");
      add(false, `the main CSS changes standard theme tokens (${list}${changes.length > 5 ? ", …" : ""}); a theme change goes in a theme folder (src/themes/<name>/, theme.mjs connect)`, config.mainCss);
    }
  }
  if (themeName === DEFAULT_THEME) {
    if (imported.length) add(false, `config says theme "${DEFAULT_THEME}", but the main CSS imports the theme "${imported.join('", "')}"`, config.mainCss);
    else if (!checks.some((check) => check.status === "fail")) add(true, "standard shadcn/ui theme, no overrides");
  } else if (!existsSync(join(root, "src", "themes", themeName, "index.css"))) add(false, `theme "${themeName}" has no src/themes/${themeName}/index.css`);
  else if (imported.length !== 1 || imported[0] !== themeName) add(false, `the main CSS must import exactly the theme "${themeName}", found ${imported.length ? `"${imported.join('", "')}"` : "none"}`, config.mainCss);
  else if (!checks.some((check) => check.status === "fail")) add(true, `custom theme "${themeName}", connected explicitly`);
  return checks;
}

// ---------- Sample data ----------

// Sample data (<Name>.sample.ts) stands in for the backend in a design pull request;
// after wiring, no source file may still import it.
function checkSampleData() {
  const checks = [];
  for (const rel of walkFiles(root, (file) => matchesAny(file, sourceGlobs))) {
    let found;
    try {
      found = importsOf(parseSource(root, rel)).filter((item) => /\.sample(\.[jt]sx?)?$/.test(item.source)).map((item) => item.source);
    } catch {
      continue;
    }
    if (found.length === 0) continue;
    const message = `imports sample data: ${[...new Set(found)].join(", ")}`;
    checks.push(
      phase === "design"
        ? { id: "sample-data", status: "skip", message: `${message} — for the developer to replace`, file: rel }
        : { id: "sample-data", status: "fail", message: `${message}; replace it with real data before merging`, file: rel },
    );
  }
  if (checks.length === 0) checks.push({ id: "sample-data", status: "pass", message: "no source file imports sample data" });
  return checks;
}

// ---------- Contracts are the designer's ----------

/** Committed only by people in `designers`, and no local edits by a developer. */
function checkContractAuthorship() {
  const rels = listContracts(root).map((file) => relative(root, file));
  if (rels.length === 0) return [{ id: "designer-owned", status: "pass", message: "no contracts yet" }];
  if (git(root, ["rev-parse", "--git-dir"]) === null) return [{ id: "designer-owned", status: "warn", message: "not a git repository; authorship not checked" }];
  const designers = new Set((config.designers ?? []).map((email) => email.toLowerCase()));
  const checks = [];
  const log = git(root, ["log", "--format=%ae|%h|%s", "--", ...rels]) ?? "";
  for (const [email, hash, subject] of log.split("\n").filter(Boolean).map((entry) => entry.split("|"))) {
    if (!designers.has(email.toLowerCase())) checks.push({ id: "designer-owned", status: "fail", message: `a contract was changed in commit ${hash} ("${subject}") by ${email}, who is not listed as a designer` });
  }
  const dirty = (git(root, ["status", "--porcelain", "--", ...rels]) ?? "").split("\n").filter(Boolean);
  if (dirty.length > 0 && role !== "designer") {
    checks.push({ id: "designer-owned", status: "fail", message: `uncommitted changes to contracts: ${dirty.map((entry) => entry.slice(3)).join(", ")}` });
  }
  if (checks.length === 0) checks.push({ id: "designer-owned", status: "pass", message: `${rels.length} contract(s), changed only by designers` });
  return checks;
}

// ---------- Run ----------

const sections = [
  ["design-system-only", "Design system only", checkDesignSystemOnly(root, config)],
  ["ui-not-restyled", "shadcn/ui not restyled", checkUiNotRestyled()],
  ["theme", "Theme", checkTheme()],
  ["sample-data", "Sample data", checkSampleData()],
  ["contracts", "Contracts", checkContractAuthorship()],
];
const results = [];
let allOk = true;
for (const [id, title, checks] of sections) {
  allOk = report(title, checks, asJson) && allOk;
  results.push({ id, checks });
}

if (asJson) console.log(JSON.stringify({ ok: allOk, phase, results }, null, 2));
else console.log(allOk ? "\nStatic check: PASS" : "\nStatic check: FAIL");
process.exit(allOk ? 0 : 1);
