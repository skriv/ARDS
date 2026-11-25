#!/usr/bin/env node
// Project-wide checks without running the app. The behaviour itself is checked by walking
// the contract's scenarios in the browser (/ards-code-review).
//   Design system only   every UI element in the source comes from HeroUI
//   HeroUI not restyled  no CSS outside the theme files restyles a HeroUI component class
//   Theme                the configured theme is connected, with no overrides in the main CSS
//   Sample data          after wiring, no source file still imports <Name>.sample.ts
//   Contracts            contracts are changed only by designers
// Usage: node static-check.mjs [--phase design|review] [--json]
//   design: the designer has just built the change; sample data is expected.
//   review: the developer has wired the logic; sample data must be gone.
import { existsSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { importsOf, parseSource } from "./lib/ast.mjs";
import { checkDesignSystemOnly } from "./lib/ds-only.mjs";
import { git, listContracts, loadConfig, loadRole, matchesAny, readJson, report, requireProjectRoot, walkFiles } from "./lib/common.mjs";

const args = process.argv.slice(2);
const asJson = args.includes("--json");
const phaseArg = args.indexOf("--phase");
const phase = phaseArg >= 0 ? args[phaseArg + 1] : "review";

const root = requireProjectRoot();
const config = loadConfig(root);
const role = loadRole(root);
const sourceGlobs = config.sourceGlobs ?? ["src/**/*.tsx", "src/**/*.jsx"];

// ---------- HeroUI component classes are restyled only inside the theme ----------

function checkHerouiNotRestyled() {
  const index = join(root, ".ards", "heroui", "components.json");
  if (!existsSync(index)) return [{ id: "heroui-not-restyled", status: "warn", message: "no .ards/heroui/components.json; run heroui-kit.mjs sync to enable this check" }];
  const blocks = new Set(readJson(index).components.flatMap((component) => (component.classes ?? []).map((name) => name.split(/--|__/)[0])));
  const pattern = new RegExp(`\\.(${[...blocks].map((block) => block.replace(/[-]/g, "\\-")).join("|")})(?:--|__|[\\s{:.,>\\[)]|$)`, "m");
  const checks = [];
  for (const rel of walkFiles(root, (file) => file.endsWith(".css") && !matchesAny(file, config.themePaths ?? []))) {
    const css = readFileSync(join(root, rel), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const match = css.match(pattern);
    if (match) checks.push({ id: "heroui-not-restyled", status: "fail", message: `.${match[1]} is restyled outside the theme files; restyle components only in a theme folder (src/themes/<name>/components/)`, file: rel });
  }
  if (checks.length === 0) checks.push({ id: "heroui-not-restyled", status: "pass", message: "no HeroUI component class is restyled outside the theme files" });
  return checks;
}

// ---------- Theme ----------

function checkTheme() {
  const checks = [];
  // The standard HeroUI theme is the default. A custom theme is a separate folder,
  // connected by one import; the main CSS itself never carries overrides.
  const themeName = config.theme ?? "heroui-default";
  const mainCssText = config.mainCss && existsSync(join(root, config.mainCss)) ? readFileSync(join(root, config.mainCss), "utf8") : "";
  const imported = [...mainCssText.matchAll(/@import\s+["'][^"']*themes\/([^"'/]+)\/index\.css["']/g)].map((match) => match[1]);
  const inline = /@layer\s+(theme|components)\b|\[data-theme=|--[\w-]+\s*:/.test(mainCssText);
  const themeCheck = (ok, message) => checks.push({ id: "theme-active", status: ok ? "pass" : "fail", message, ...(ok ? {} : { file: config.mainCss }) });
  if (inline) themeCheck(false, "the main CSS overrides tokens or component styles; overrides belong in a theme folder (src/themes/<name>/)");
  if (themeName === "heroui-default") {
    if (imported.length) themeCheck(false, `config says theme "heroui-default", but the main CSS imports the theme "${imported.join('", "')}"`);
    else if (!inline) themeCheck(true, "standard HeroUI theme, no overrides");
  } else {
    const folderOk = existsSync(join(root, "src", "themes", themeName, "index.css"));
    const html = existsSync(join(root, "index.html")) ? readFileSync(join(root, "index.html"), "utf8") : null;
    const htmlOk = html === null || !config.themeAttribute || html.includes(`data-theme="${config.themeAttribute}"`);
    if (!folderOk) themeCheck(false, `theme "${themeName}" has no src/themes/${themeName}/index.css`);
    else if (imported.length !== 1 || imported[0] !== themeName) themeCheck(false, `the main CSS must import exactly the theme "${themeName}", found ${imported.length ? `"${imported.join('", "')}"` : "none"}`);
    else if (!htmlOk) themeCheck(false, `index.html must set data-theme="${config.themeAttribute}" on <html>`);
    else if (!inline) themeCheck(true, `custom theme "${themeName}", connected explicitly`);
  }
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
  ["heroui-not-restyled", "HeroUI not restyled", checkHerouiNotRestyled()],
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
