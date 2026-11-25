#!/usr/bin/env node
// Diagnoses a project for ARDS and, with --write, creates the .ards/ folder.
// Usage: node init-project.mjs [--write] [--role designer|developer] [--json]
// It never installs packages and never edits the project's own source files,
// except for adding ignore lines to .gitignore.
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { git, installedVersion, walkFiles } from "./lib/common.mjs";
import { legacyFiles } from "./lib/ds-only.mjs";

const args = process.argv.slice(2);
const write = args.includes("--write");
const asJson = args.includes("--json");
const roleArg = args.indexOf("--role");
const role = roleArg >= 0 ? args[roleArg + 1] : "designer";
const root = process.cwd();

const fail = (message) => {
  console.error(message);
  process.exit(2);
};
if (!existsSync(join(root, "package.json"))) fail("No package.json here. Run this from the root of the project.");

const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const deps = { ...pkg.dependencies, ...pkg.devDependencies };
const installed = (name) => installedVersion(root, name);
const major = (version) => (version ? Number(version.split(".")[0]) : null);
const has = (command) => {
  try {
    execFileSync("which", [command], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
};

const react = installed("react");
const tailwind = installed("tailwindcss");
const heroui = installed("@heroui/react");
const bundler = deps.next ? "next" : deps.vite ? "vite" : "unknown";
const packageManager = existsSync(join(root, "pnpm-lock.yaml"))
  ? "pnpm"
  : existsSync(join(root, "yarn.lock"))
    ? "yarn"
    : existsSync(join(root, "bun.lock")) || existsSync(join(root, "bun.lockb"))
      ? "bun"
      : "npm";
const cssFiles = walkFiles(root, (rel) => rel.endsWith(".css"));
const mainCss = cssFiles.find((rel) => /@import\s+["']tailwindcss["']/.test(readFileSync(join(root, rel), "utf8"))) ?? null;
const herouiCss = mainCss ? /@import\s+["']@heroui\/styles["']/.test(readFileSync(join(root, mainCss), "utf8")) : false;

const diagnosis = {
  root,
  bundler,
  packageManager,
  node: process.versions.node,
  react,
  tailwind,
  heroui,
  mainCss,
  herouiCssImported: herouiCss,
  agentBrowser: has("agent-browser"),
  ffmpeg: has("ffmpeg"),
  alreadyConnected: existsSync(join(root, ".ards", "config.json")),
  blockers: [],
  todo: [],
};

if (major(react) === null) diagnosis.blockers.push("React is not installed (run the project's install first).");
else if (major(react) < 19) diagnosis.blockers.push(`React ${react} found; HeroUI v3 needs React 19 or newer.`);
if (major(tailwind) === null) diagnosis.blockers.push("Tailwind CSS is not installed; HeroUI v3 needs Tailwind CSS v4.");
else if (major(tailwind) < 4) diagnosis.blockers.push(`Tailwind CSS ${tailwind} found; HeroUI v3 needs v4.`);
if (major(process.versions.node) < 22) diagnosis.blockers.push(`Node ${process.versions.node} found; the ARDS scripts need Node 22 or newer.`);
if (!mainCss) diagnosis.blockers.push('No CSS file with @import "tailwindcss" was found.');

if (!heroui) diagnosis.todo.push("Download HeroUI in full: node <ARDS>/scripts/heroui-kit.mjs sync --latest (after --write)");
if (mainCss && !herouiCss) diagnosis.todo.push(`Add @import "@heroui/styles"; right after @import "tailwindcss"; in ${mainCss}`);
if (!diagnosis.agentBrowser) diagnosis.todo.push("Install the browser tool: npm install -g agent-browser && agent-browser install");
if (!diagnosis.ffmpeg) diagnosis.todo.push("Install ffmpeg (only needed for /ards-record).");

if (write && diagnosis.blockers.length === 0) {
  const ards = join(root, ".ards");
  for (const dir of ["contracts", "recordings"]) mkdirSync(join(ards, dir), { recursive: true });

  const email = git(root, ["config", "user.email"]);
  const configFile = join(ards, "config.json");
  if (!existsSync(configFile)) {
    const config = {
      ardsVersion: "0.1",
      packageManager,
      devCommand: `${packageManager}${packageManager === "npm" ? " run" : ""} dev`,
      devUrl: "http://localhost:5173",
      mainCss,
      // "heroui-default" = the standard HeroUI theme with no overrides. It changes only on an explicit request.
      theme: "heroui-default",
      baseBranch: git(root, ["symbolic-ref", "--short", "refs/remotes/origin/HEAD"])?.replace(/^origin\//, "") ?? "main",
      themePaths: [mainCss, "src/themes/**", "DESIGN.md", "index.html"],
      designers: role === "designer" && email ? [email] : [],
      // Design system only: every element comes from HeroUI. Files listed in "legacy"
      // are not migrated yet and only warn; /ards-design removes a file once it is converted.
      sourceGlobs: ["src/**/*.tsx", "src/**/*.jsx"],
      allowedImports: [],
      legacy: [],
    };
    config.legacy = legacyFiles(root, config);
    writeFileSync(configFile, `${JSON.stringify(config, null, 2)}\n`);
  }
  writeFileSync(join(ards, "local.json"), `${JSON.stringify({ role }, null, 2)}\n`);

  const ignore = join(root, ".gitignore");
  const current = existsSync(ignore) ? readFileSync(ignore, "utf8") : "";
  const lines = [".ards/local.json", ".ards/reports/", ".ards/tmp/", ".ards/heroui/"].filter((line) => !current.split("\n").includes(line));
  if (lines.length) appendFileSync(ignore, `${current.endsWith("\n") || current === "" ? "" : "\n"}# ARDS local files\n${lines.join("\n")}\n`);

  diagnosis.written = true;
}

if (asJson) console.log(JSON.stringify(diagnosis, null, 2));
else {
  console.log(`Project: ${root}`);
  console.log(`  bundler ${bundler}, ${packageManager}, Node ${diagnosis.node}`);
  console.log(`  React ${react ?? "not installed"}, Tailwind CSS ${tailwind ?? "not installed"}, HeroUI ${heroui ?? "not installed"}`);
  console.log(`  main CSS: ${mainCss ?? "not found"}; agent-browser: ${diagnosis.agentBrowser ? "yes" : "no"}; ffmpeg: ${diagnosis.ffmpeg ? "yes" : "no"}`);
  if (diagnosis.blockers.length) console.log(`\nCannot connect yet:\n${diagnosis.blockers.map((line) => `  - ${line}`).join("\n")}`);
  if (diagnosis.todo.length) console.log(`\nStill to do:\n${diagnosis.todo.map((line) => `  - ${line}`).join("\n")}`);
  if (diagnosis.written) console.log(`\n.ards/ is set up. Role on this machine: ${role}.`);
}
process.exit(diagnosis.blockers.length ? 1 : 0);
