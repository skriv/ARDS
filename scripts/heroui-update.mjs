#!/usr/bin/env node
// Checks for a new HeroUI release and, on apply, brings everything local up to date:
// the packages, the local kit (.ards/heroui/), HeroUI's skills and the rules block —
// then reports exactly what changed and which of the project's components and
// contracts it touches. Contracts are never changed here: /ards-update re-checks them
// after the update.
// Usage: node heroui-update.mjs check [--json] [--max-age <hours>]
//        node heroui-update.mjs apply [--version <x.y.z>] [--json]
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { importsOf, parseSource } from "./lib/ast.mjs";
import { contractId, installedVersion as versionOf, listContracts, loadConfig, parseContract, readJson, requireProjectRoot } from "./lib/common.mjs";
import { sourceFiles } from "./lib/ds-only.mjs";

const [command = "check", ...flags] = process.argv.slice(2);
const asJson = flags.includes("--json");
const flag = (name) => (flags.includes(name) ? flags[flags.indexOf(name) + 1] : null);
const here = dirname(fileURLToPath(import.meta.url));
const root = requireProjectRoot();
const config = loadConfig(root);
const kit = join(root, ".ards", "heroui");
const cacheFile = join(root, ".ards", "tmp", "heroui-check.json");

const installedVersion = () => versionOf(root);
const kitVersion = () => {
  try {
    return readJson(join(kit, "manifest.json")).version;
  } catch {
    return null;
  }
};
const newer = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split("-")[0].split(".").map(Number));
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
};

async function latestVersion(maxAgeHours) {
  if (maxAgeHours && existsSync(cacheFile)) {
    try {
      const cached = readJson(cacheFile);
      if (Date.now() - Date.parse(cached.checkedAt) < maxAgeHours * 3600e3) return { ...cached, cached: true };
    } catch {}
  }
  try {
    const response = await fetch("https://registry.npmjs.org/@heroui/react/latest", { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error(`registry answered ${response.status}`);
    const result = { latest: (await response.json()).version, checkedAt: new Date().toISOString() };
    mkdirSync(dirname(cacheFile), { recursive: true });
    writeFileSync(cacheFile, `${JSON.stringify(result)}\n`);
    return result;
  } catch (error) {
    return { latest: null, error: error.message };
  }
}

export async function check(maxAgeHours) {
  const installed = installedVersion();
  const { latest, error, checkedAt } = await latestVersion(maxAgeHours);
  const kitIs = kitVersion();
  return {
    installed,
    latest,
    kit: kitIs,
    checkedAt: checkedAt ?? null,
    updateAvailable: Boolean(installed && latest && newer(latest, installed)),
    kitStale: Boolean(installed && kitIs !== installed),
    error: error ?? null,
  };
}

// ---------- what changed between two kits ----------

function hashTree(dir) {
  const map = new Map();
  const visit = (current) => {
    for (const name of readdirSync(current)) {
      const full = join(current, name);
      if (statSync(full).isDirectory()) visit(full);
      else map.set(relative(dir, full).split(sep).join("/"), createHash("sha256").update(readFileSync(full)).digest("hex"));
    }
  };
  if (existsSync(dir)) visit(dir);
  return map;
}

function snapshot() {
  const files = hashTree(kit);
  for (const name of ["manifest.json", "components.json", "tokens.json"]) files.delete(name); // generated; tokens are compared by value
  const skills = hashTree(join(root, ".claude", "skills"));
  for (const [path, hash] of skills) if (path.startsWith("heroui-")) files.set(`skills/${path}`, hash);
  let tokens = [];
  try {
    tokens = readJson(join(kit, "tokens.json")).blocks;
  } catch {}
  return { files, tokens };
}

/** Where a kit file belongs: a component slug with the part that changed, or a general area. */
function classify(path) {
  let match;
  if ((match = path.match(/^docs\/components\/([^/]+)\.md$/))) return { component: match[1], part: "docs" };
  if ((match = path.match(/^source\/react\/components\/([^/]+)\//))) return { component: match[1], part: "source" };
  if ((match = path.match(/^source\/styles\/components\/([^/]+)\.css$/))) return { component: match[1], part: "styles" };
  if (path.startsWith("docs/guides/")) return { area: "guides" };
  if (path.startsWith("themes/")) return { area: "theme" };
  if (path.startsWith("source/styles/")) return { area: "base styles" };
  if (path.startsWith("skills/")) return { area: "HeroUI skills" };
  if (path === "DESIGN.md") return { area: "DESIGN.md" };
  return { area: "other" };
}

function diff(before, after) {
  const components = new Map();
  const areas = new Map();
  const note = (path, kind) => {
    const where = classify(path);
    if (where.component) {
      const entry = components.get(where.component) ?? { slug: where.component, parts: new Set(), added: false, removed: false };
      entry.parts.add(where.part);
      components.set(where.component, entry);
      entry[`${where.part}:${kind}`] = true;
    } else {
      const list = areas.get(where.area) ?? [];
      list.push(`${kind} ${path}`);
      areas.set(where.area, list);
    }
  };
  for (const [path, hash] of after.files) {
    if (!before.files.has(path)) note(path, "added");
    else if (before.files.get(path) !== hash) note(path, "changed");
  }
  for (const path of before.files.keys()) if (!after.files.has(path)) note(path, "removed");

  const slugsOf = (snap) => new Set([...snap.files.keys()].map((path) => classify(path).component).filter(Boolean));
  const [had, has] = [slugsOf(before), slugsOf(after)];
  for (const entry of components.values()) {
    entry.added = !had.has(entry.slug);
    entry.removed = !has.has(entry.slug);
    entry.parts = [...entry.parts].sort();
    // Docs alone never change how a component renders; source or styles can.
    entry.rendering = entry.parts.includes("source") || entry.parts.includes("styles");
  }

  const flat = (blocks) => new Map(blocks.flatMap((block) => Object.entries(block.variables).map(([name, value]) => [`${block.selector} | ${name}`, value])));
  const [oldTokens, newTokens] = [flat(before.tokens), flat(after.tokens)];
  const tokens = [];
  for (const [key, value] of newTokens) {
    if (!oldTokens.has(key)) tokens.push({ token: key, from: null, to: value });
    else if (oldTokens.get(key) !== value) tokens.push({ token: key, from: oldTokens.get(key), to: value });
  }
  for (const [key, value] of oldTokens) if (!newTokens.has(key)) tokens.push({ token: key, from: value, to: null });

  return { components: [...components.values()].sort((a, b) => a.slug.localeCompare(b.slug)), areas: Object.fromEntries(areas), tokens };
}

// ---------- what the project uses ----------

const slugOf = (name) => name.split(".")[0].replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();

/** HeroUI component slugs a source file imports. */
function slugsIn(rel) {
  if (!existsSync(join(root, rel))) return new Set();
  return new Set(
    importsOf(parseSource(root, rel))
      .filter((item) => item.imported && /^@heroui\/react(\/|$)/.test(item.source))
      .map((item) => slugOf(item.imported)),
  );
}

function usedComponents() {
  const used = new Map(); // slug -> Set(files)
  for (const rel of sourceFiles(root, config)) {
    for (const slug of slugsIn(rel)) used.set(slug, (used.get(slug) ?? new Set()).add(rel));
  }
  return used;
}

/** A contract depends on every HeroUI component rendered by the files in its Scope. */
function contractsBySlug() {
  const map = new Map();
  for (const file of listContracts(root)) {
    const id = contractId(file);
    for (const rel of parseContract(file).scope) {
      for (const slug of slugsIn(rel)) map.set(slug, [...new Set([...(map.get(slug) ?? []), id])]);
    }
  }
  return map;
}

// ---------- commands ----------

if (command === "check") {
  const maxAge = Number(flag("--max-age")) || 0;
  const result = await check(maxAge);
  if (asJson) console.log(JSON.stringify(result, null, 2));
  else if (!result.installed) console.log("@heroui/react is not installed. Run /ards-init.");
  else if (result.error) console.log(`Installed HeroUI ${result.installed}. Could not reach the npm registry (${result.error}).`);
  else if (result.updateAvailable) console.log(`HeroUI ${result.latest} is available; installed is ${result.installed}. Apply with /ards-update (heroui-update.mjs apply).`);
  else console.log(`HeroUI ${result.installed} is the latest release.${result.kitStale ? " The local kit is out of date: run heroui-kit.mjs sync." : ""}`);
  process.exit(result.updateAvailable || result.kitStale ? 1 : 0);
}

if (command === "apply") {
  const runKit = (extra) => {
    const result = spawnSync(process.execPath, [join(here, "heroui-kit.mjs"), "sync", ...extra, "--json"], { cwd: root, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
    if (result.status !== 0) {
      console.error(result.stderr || result.stdout);
      process.exit(2);
    }
    return JSON.parse(result.stdout);
  };

  const from = installedVersion();
  if (!from) {
    console.error("@heroui/react is not installed. Run /ards-init.");
    process.exit(2);
  }
  // A kit of the current version is the "before" side of the comparison.
  if (kitVersion() !== from) runKit([]);
  const before = snapshot();

  const target = flag("--version") ?? (await latestVersion(0)).latest;
  if (!target) {
    console.error("Could not reach the npm registry to find the newest HeroUI. Try again, or name a version with --version <x.y.z>.");
    process.exit(2);
  }
  const manifest = runKit(["--version", target, "--upgrade"]);
  const to = manifest.version;
  const after = snapshot();
  const changes = diff(before, after);

  const used = usedComponents();
  const contracts = contractsBySlug();
  const affected = changes.components
    .filter((item) => used.has(item.slug) || contracts.has(item.slug))
    .map((item) => ({ ...item, files: [...(used.get(item.slug) ?? [])].sort(), contracts: contracts.get(item.slug) ?? [] }));
  const affectedContracts = [...new Set(affected.filter((item) => item.rendering).flatMap((item) => item.contracts))].sort();
  const allContracts = listContracts(root).map(contractId).sort();
  const globalChange = changes.tokens.length > 0 || Boolean(changes.areas["base styles"]) || Boolean(changes.areas.theme);
  const rendering = changes.components.filter((item) => item.rendering);

  const report = {
    from,
    to,
    updated: from !== to,
    kitComplete: manifest.complete,
    warnings: manifest.warnings,
    componentsChanged: changes.components,
    usedAndChanged: affected,
    affectedContracts,
    // A token or base-style change can move any component, so then every contract is re-checked.
    recheckContracts: globalChange ? allContracts : affectedContracts,
    globalChange,
    tokensChanged: changes.tokens,
    otherChanges: changes.areas,
  };

  const lines = [`# HeroUI update — ${from} → ${to}`, ""];
  if (!report.updated) lines.push(`HeroUI ${to} was already installed; the local kit was rebuilt.`, "");
  lines.push(
    `${rendering.length} component(s) changed in source or styles, ${affected.filter((item) => item.rendering).length} of them used in this project; ${changes.components.length - rendering.length} more changed only in their docs. ${changes.tokens.length} theme token(s) changed.`,
    "",
    report.recheckContracts.length
      ? `Contracts to re-check: ${report.recheckContracts.map((id) => `\`${id}\``).join(", ")}.${globalChange ? " All of them, because base styles or the theme changed, which can move any component." : ""}`
      : "No contract is touched by this update.",
  );
  if (affected.length) {
    lines.push("", "## Components this project uses", "", "| Component | What changed | Used in | Contracts |", "| --- | --- | --- | --- |");
    for (const item of affected) lines.push(`| ${item.slug} | ${item.parts.join(", ")} | ${item.files.join(", ") || "—"} | ${item.contracts.join(", ") || "—"} |`);
  }
  const rest = changes.components.filter((item) => !affected.some((hit) => hit.slug === item.slug));
  if (rest.length) {
    lines.push("", "## Other components", "", "| Component | What changed |", "| --- | --- |");
    for (const item of rest) lines.push(`| ${item.slug}${item.added ? " (new)" : item.removed ? " (removed)" : ""} | ${item.parts.join(", ")} |`);
  }
  if (changes.tokens.length) {
    lines.push("", "## Theme tokens", "", "| Token | Was | Now |", "| --- | --- | --- |");
    for (const item of changes.tokens) lines.push(`| \`${item.token.split(" | ")[1]}\` in \`${item.token.split(" | ")[0].slice(0, 40)}\` | ${item.from ?? "—"} | ${item.to ?? "removed"} |`);
  }
  for (const [area, list] of Object.entries(changes.areas)) {
    lines.push("", `## ${area[0].toUpperCase()}${area.slice(1)}`, "", ...list.slice(0, 40).map((entry) => `- ${entry}`));
    if (list.length > 40) lines.push(`- …and ${list.length - 40} more`);
  }
  for (const warning of manifest.warnings) lines.push("", `WARNING: ${warning}`);

  const reportFile = join(root, ".ards", "reports", "heroui-update.md");
  mkdirSync(dirname(reportFile), { recursive: true });
  writeFileSync(reportFile, `${lines.join("\n")}\n`);
  writeFileSync(reportFile.replace(/\.md$/, ".json"), `${JSON.stringify(report, null, 2)}\n`);

  if (asJson) console.log(JSON.stringify(report, null, 2));
  else {
    console.log(lines.slice(0, 6).join("\n"));
    console.log("\nFull report: .ards/reports/heroui-update.md");
    console.log("Next: build the project, then review.mjs to see which contracts still hold.");
  }
  process.exit(0);
}

console.error("Usage: heroui-update.mjs check | apply [--version <x.y.z>]");
process.exit(2);
