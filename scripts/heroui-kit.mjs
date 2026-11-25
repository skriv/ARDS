#!/usr/bin/env node
// Keeps a complete local copy of HeroUI next to the project, matched to the installed
// version, so a designer or PM works with the framework and its theme offline:
//   .ards/heroui/docs/      component and guide docs (from the installed package)
//   .ards/heroui/source/    component source (.tsx) and style source (.css)
//   .ards/heroui/themes/    the standard theme and the Theme Builder presets
//   .ards/heroui/tokens.json, components.json, DESIGN.md, manifest.json
//   .claude/skills/heroui-react, heroui-theming     HeroUI's own agent skills
//   CLAUDE.md / AGENTS.md   a managed block with the rules and where everything is
//
// Usage: node heroui-kit.mjs sync [--latest | --version <x.y.z>] [--json]   |   node heroui-kit.mjs status [--json]
//   --latest   first install of a project: install the newest @heroui/react and @heroui/styles
//   --version  first install exactly that version of both
//   Once HeroUI is installed, a version change goes through heroui-update.mjs apply.
// Nothing downloaded is executed: files are copied from the package and from the
// HeroUI git repository at the tag of the installed version.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { installedVersion, loadConfig, requireProjectRoot } from "./lib/common.mjs";
import { ruleText } from "./lib/ds-only.mjs";

const REPO = "https://github.com/heroui-inc/heroui";
const SPARSE = ["skills/heroui-react", "skills/heroui-theming", "packages/react/src", "packages/styles", "apps/docs/public/react", "apps/docs/src/styles"];

const [command = "status", ...flags] = process.argv.slice(2);
const asJson = flags.includes("--json");
const root = requireProjectRoot();
const config = loadConfig(root);
const kit = join(root, ".ards", "heroui");
const manifestFile = join(kit, "manifest.json");

const pkgVersion = (name) => installedVersion(root, name);
const readManifest = () => {
  try {
    return JSON.parse(readFileSync(manifestFile, "utf8"));
  } catch {
    return null;
  }
};
const countFiles = (dir) => {
  if (!existsSync(dir)) return 0;
  let total = 0;
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    total += statSync(full).isDirectory() ? countFiles(full) : 1;
  }
  return total;
};
const log = (line) => {
  if (!asJson) console.log(line);
};

function status() {
  const installed = pkgVersion("@heroui/react");
  const manifest = readManifest();
  const state = !installed ? "not-installed" : !manifest ? "missing" : manifest.version !== installed ? "stale" : manifest.complete ? "ok" : "partial";
  return { state, installed, kit: manifest?.version ?? null, syncedAt: manifest?.syncedAt ?? null, complete: manifest?.complete ?? false };
}

// ---------- generated indexes ----------

/** Theme tokens from a variables.css: [{ selector, variables: { "--accent": "…" } }]. */
function parseTokens(css) {
  const blocks = [];
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const pattern = /([^{}]+)\{([^{}]*)\}/g;
  let match;
  while ((match = pattern.exec(text))) {
    const selector = match[1].replace(/@layer[^{]*$/, "").trim().replace(/\s+/g, " ");
    const variables = {};
    for (const declaration of match[2].split(";")) {
      const at = declaration.indexOf(":");
      const name = declaration.slice(0, at).trim();
      if (at > 0 && name.startsWith("--")) variables[name] = declaration.slice(at + 1).trim().replace(/\s+/g, " ");
    }
    if (selector && Object.keys(variables).length) blocks.push({ selector, variables });
  }
  return blocks;
}

function buildComponentsIndex() {
  const docs = join(kit, "docs", "components");
  const styles = join(kit, "source", "styles", "components");
  const reactSrc = join(kit, "source", "react", "components");
  const items = [];
  for (const file of existsSync(docs) ? readdirSync(docs).filter((name) => name.endsWith(".md")).sort() : []) {
    const slug = file.replace(/\.md$/, "");
    const text = readFileSync(join(docs, file), "utf8");
    const cssFile = join(styles, `${slug}.css`);
    const classes = existsSync(cssFile)
      ? [...new Set((readFileSync(cssFile, "utf8").match(/\.[a-z][a-z0-9-]*(?:(?:__|--)[a-z0-9-]+)*/g) ?? []).map((name) => name.slice(1)))].sort()
      : [];
    items.push({
      slug,
      name: (text.match(/^# (.+)$/m) ?? [])[1] ?? slug,
      summary: (text.match(/^> (.+)$/m) ?? [])[1] ?? "",
      docs: `.ards/heroui/docs/components/${file}`,
      source: existsSync(join(reactSrc, slug)) ? `.ards/heroui/source/react/components/${slug}/` : null,
      styles: existsSync(cssFile) ? `.ards/heroui/source/styles/components/${slug}.css` : null,
      classes,
    });
  }
  return items;
}

// ---------- the managed rules block ----------

function rulesBlock(version) {
  return `<!-- ards:start (managed by ARDS; edit .ards/config.json, not this block) -->
## UI rules for this project (ARDS)

- **Design system only (HeroUI v${version}).** ${ruleText()}
- **Theme.** The active theme is \`${config.theme ?? "heroui-default"}\` (see \`.ards/config.json\`). \`heroui-default\` is the standard HeroUI theme with no overrides. A custom theme is a separate folder in \`src/themes/<name>/\`, connected with \`theme.mjs connect\`.
- **Read before you build.** HeroUI is available locally, matched to the installed version:
  - \`.ards/heroui/docs/llms.txt\` — index of every component and guide; read the component page before using it.
  - \`.ards/heroui/components.json\` — every component with its docs, source, style file and BEM classes.
  - \`.ards/heroui/tokens.json\` and \`.ards/heroui/themes/\` — theme tokens, the standard theme, Theme Builder presets.
  - \`.ards/heroui/source/\` — component source (\`react/\`) and style source (\`styles/\`).
  - [DESIGN.md](./DESIGN.md) — visual and interaction guidance; follow it.
- **Contracts.** Design changes are made with \`/ards-design\`; each pull request carries one contract, \`.ards/contracts/<id>.md\`: the whole flow the change builds, as scenarios. \`/ards-code-review\` walks every scenario on the wired screen.
<!-- ards:end -->`;
}

function writeRules(version) {
  const block = rulesBlock(version);
  const targets = ["CLAUDE.md", "AGENTS.md"].filter((name) => existsSync(join(root, name)));
  if (targets.length === 0) targets.push("CLAUDE.md");
  for (const name of targets) {
    const file = join(root, name);
    const current = existsSync(file) ? readFileSync(file, "utf8") : "";
    const managed = /<!-- ards:start[\s\S]*?<!-- ards:end -->/;
    const next = managed.test(current) ? current.replace(managed, block) : `${current}${current && !current.endsWith("\n\n") ? (current.endsWith("\n") ? "\n" : "\n\n") : ""}${block}\n`;
    if (next !== current) writeFileSync(file, next);
  }
  return targets;
}

// ---------- sync ----------

function sync() {
  // --latest installs the newest release; --version <x.y.z> installs exactly that one.
  const versionAt = flags.indexOf("--version");
  const wanted = flags.includes("--latest") ? "latest" : versionAt >= 0 ? flags[versionAt + 1] : null;
  // Changing the version of an installed HeroUI goes through heroui-update.mjs, which reports what changed.
  if (wanted && pkgVersion("@heroui/react") && readManifest() && !flags.includes("--upgrade")) {
    console.error("HeroUI is already installed here. To move to another version use /ards-update (heroui-update.mjs apply), which also reports what changed. To rebuild the local kit for the installed version, run sync without --latest.");
    process.exit(2);
  }
  if (wanted) {
    const pm = config.packageManager ?? "npm";
    log(`Installing HeroUI ${wanted} with ${pm}…`);
    execFileSync(pm, [pm === "npm" ? "install" : "add", `@heroui/react@${wanted}`, `@heroui/styles@${wanted}`], { cwd: root, stdio: asJson ? "ignore" : "inherit" });
  }
  const version = pkgVersion("@heroui/react");
  if (!version) {
    console.error("@heroui/react is not installed. Run /ards-init, or this command with --latest.");
    process.exit(2);
  }
  const stylesVersion = pkgVersion("@heroui/styles");

  rmSync(kit, { recursive: true, force: true });
  mkdirSync(kit, { recursive: true });
  const contents = [];
  const warnings = [];
  if (stylesVersion !== version) warnings.push(`@heroui/styles is ${stylesVersion}, @heroui/react is ${version}; they should match.`);

  // 1. Docs: from the installed package, so they always match it.
  const packageDocs = join(root, "node_modules", "@heroui", "react", "docs");
  if (existsSync(packageDocs)) {
    cpSync(packageDocs, join(kit, "docs"), { recursive: true, dereference: true });
    contents.push("docs");
  } else {
    warnings.push(`@heroui/react ${version} does not ship its docs in the package, so .ards/heroui/docs/ is empty for this version; component source and styles are still copied.`);
  }

  // 2. Source, themes, skills, design guide: from the repository at the same version.
  let commit = null;
  const tag = `v${version}`;
  const clone = mkdtempSync(join(tmpdir(), "ards-heroui-"));
  try {
    const run = (args) => execFileSync("git", args, { cwd: clone, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
    log(`Fetching HeroUI ${tag} from ${REPO}…`);
    execFileSync("git", ["clone", "--quiet", "--depth", "1", "--branch", tag, "--filter=blob:none", "--sparse", "-c", "advice.detachedHead=false", REPO, clone], { stdio: ["ignore", "pipe", "pipe"] });
    run(["sparse-checkout", "set", ...SPARSE]);
    commit = run(["rev-parse", "HEAD"]);

    cpSync(join(clone, "packages", "react", "src"), join(kit, "source", "react"), { recursive: true });
    // Themes are kept once, in .ards/heroui/themes/ (below), not again under source/styles/.
    for (const part of ["base", "components", "utilities", "variants", "index.css"]) {
      const from = join(clone, "packages", "styles", part);
      if (existsSync(from)) cpSync(from, join(kit, "source", "styles", part), { recursive: true });
    }
    contents.push("source/react", "source/styles");

    cpSync(join(clone, "packages", "styles", "themes"), join(kit, "themes"), { recursive: true });
    const presets = join(clone, "apps", "docs", "src", "styles", "theme-presets.css");
    if (existsSync(presets)) cpSync(presets, join(kit, "themes", "presets.css"));
    contents.push("themes");

    const design = join(clone, "apps", "docs", "public", "react", "DESIGN.md");
    if (existsSync(design)) {
      cpSync(design, join(kit, "DESIGN.md"));
      contents.push("DESIGN.md");
    }

    for (const skill of ["heroui-react", "heroui-theming"]) {
      const from = join(clone, "skills", skill);
      const to = join(root, ".claude", "skills", skill);
      if (!existsSync(from)) {
        warnings.push(`HeroUI ${tag} has no ${skill} skill in its repository; the copy in .claude/skills/ (if any) was left as it is.`);
        continue;
      }
      rmSync(to, { recursive: true, force: true });
      cpSync(from, to, { recursive: true });
      contents.push(`.claude/skills/${skill}`);
    }
  } catch (error) {
    // Offline or no such tag: fall back to what the installed packages carry.
    warnings.push(`Could not fetch ${tag} from the HeroUI repository (${String(error.stderr || error.message).trim().split("\n").pop()}). Component source, Theme Builder presets and HeroUI skills were not copied; styles and the standard theme come from the installed package.`);
    const dist = join(root, "node_modules", "@heroui", "styles", "dist");
    rmSync(join(kit, "source"), { recursive: true, force: true });
    cpSync(join(dist, "components"), join(kit, "source", "styles", "components"), { recursive: true, dereference: true });
    rmSync(join(kit, "themes"), { recursive: true, force: true });
    cpSync(join(dist, "themes"), join(kit, "themes"), { recursive: true, dereference: true });
    contents.push("source/styles (built)", "themes");
  } finally {
    rmSync(clone, { recursive: true, force: true });
  }

  // 3. Indexes for agents and checks.
  const variables = join(kit, "themes", "default", "variables.css");
  if (existsSync(variables)) {
    writeFileSync(join(kit, "tokens.json"), `${JSON.stringify({ theme: "heroui-default", version, blocks: parseTokens(readFileSync(variables, "utf8")) }, null, 2)}\n`);
    contents.push("tokens.json");
  }
  const components = buildComponentsIndex();
  writeFileSync(join(kit, "components.json"), `${JSON.stringify({ version, components }, null, 2)}\n`);
  contents.push("components.json");

  // 4. The project's own design guide and rules.
  if (!existsSync(join(root, "DESIGN.md")) && existsSync(join(kit, "DESIGN.md"))) cpSync(join(kit, "DESIGN.md"), join(root, "DESIGN.md"));
  const rules = writeRules(version);

  const manifest = {
    version,
    tag,
    commit,
    repository: REPO,
    syncedAt: new Date().toISOString(),
    complete: commit !== null && existsSync(join(kit, "docs")),
    components: components.length,
    files: countFiles(kit),
    contents,
    rulesIn: rules,
    warnings,
  };
  writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}

if (command === "sync") {
  const manifest = sync();
  if (asJson) console.log(JSON.stringify(manifest, null, 2));
  else {
    console.log(`HeroUI ${manifest.version} is available locally in .ards/heroui/ (${manifest.files} files, ${manifest.components} components).`);
    console.log(`  ${manifest.contents.join(", ")}`);
    console.log(`  rules written to ${manifest.rulesIn.join(", ")}`);
    for (const warning of manifest.warnings) console.log(`  WARNING: ${warning}`);
  }
  process.exit(0);
}

const current = status();
if (asJson) console.log(JSON.stringify(current, null, 2));
else {
  const text = {
    ok: `Local HeroUI kit matches the installed version ${current.installed}.`,
    partial: `Local HeroUI kit is ${current.kit} but incomplete: this version lacks some parts, or it was built without network. Run: heroui-kit.mjs sync`,
    stale: `Local HeroUI kit is ${current.kit}, installed is ${current.installed}. Run: heroui-kit.mjs sync`,
    missing: "No local HeroUI kit yet. Run: heroui-kit.mjs sync",
    "not-installed": "@heroui/react is not installed. Run /ards-init.",
  };
  console.log(text[current.state]);
}
process.exit(current.state === "ok" ? 0 : 1);
