#!/usr/bin/env node
// Sets shadcn/ui up in a project connected to ARDS and keeps the agent context around it:
//   components.json, src/lib/utils.ts, theme tokens   `shadcn init -b radix` (only if missing)
//   .claude/skills/shadcn/                            the official shadcn skill (`skills add shadcn/ui`)
//   .mcp.json → shadcn                                the shadcn MCP server (`shadcn mcp init --client claude`)
//   .ards/theme.base.json                             the standard theme tokens, as init wrote them
//   DESIGN.md                                         token table and usage guide (created if missing)
//   CLAUDE.md / AGENTS.md                             a managed block with the rules
//
// Usage: node shadcn-kit.mjs setup [--base radix|base|aria] [--preset <name|code>] [--rebase-theme] [--json]
//        node shadcn-kit.mjs status [--json]
//        node shadcn-kit.mjs rules        rewrite only the managed rules block in CLAUDE.md / AGENTS.md
// Component source is copied into the project by the shadcn CLI; nothing else downloaded is executed.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { loadConfig, readJson, requireProjectRoot } from "./lib/common.mjs";
import { ruleText } from "./lib/ds-only.mjs";
import {
  DEFAULT_BASE,
  DEFAULT_PRESET,
  DEFAULT_THEME,
  THEME_BASE_FILE,
  designSystem,
  installedComponents,
  readComponentsJson,
  runPackage,
  shadcn,
  shadcnInfo,
  tokensOf,
  uiLocation,
} from "./lib/shadcn.mjs";

const [command = "status", ...flags] = process.argv.slice(2);
const asJson = flags.includes("--json");
const flag = (name, fallback) => (flags.includes(name) ? flags[flags.indexOf(name) + 1] : fallback);
const root = requireProjectRoot();
const config = loadConfig(root);
const pm = config.packageManager ?? "npm";
const SKILL_DIR = join(".claude", "skills", "shadcn");
const ds = designSystem(root, config);
const log = (line) => {
  if (!asJson) console.log(line);
};

// ---------- the managed rules block ----------

function rulesBlock() {
  const ui = uiLocation(root);
  const components = readComponentsJson(root) ?? {};
  return `<!-- ards:start (managed by ARDS; edit .ards/config.json, not this block) -->
## UI rules for this project (ARDS)

- **Design system only (shadcn/ui, ${components.style ?? "radix"}).** ${ruleText()}
${
    ds
      ? `- **Design system: ${ds.name}.** The theme and every component come from the \`${ds.registry}\` registry (${ds.repo ? `\`${ds.repo}\`, ` : ""}pinned to \`${ds.ref ?? "?"}\` in \`components.json\`; needs ${ds.tokenVars.map((name) => `\`${name}\``).join(", ") || "its token"} in the environment). Components come into \`${ui.dir}/\` only through \`shadcn add ${ds.registry}/<name>\`; read \`shadcn docs <name>\` before using one. Never edit a component or a theme token here: a style change is a pull request to the design-system repo, and a new version arrives with \`/ards-update\`.`
      : `- **Add, don't write.** Components come into \`${ui.dir}/\` only through the CLI: \`shadcn add <name>\`. Before choosing, run \`shadcn info --json\` (installed components, base, icon library), read \`shadcn docs <name>\`, and search with \`shadcn search @shadcn -q "<what>"\` or the \`shadcn\` MCP server. Before overwriting a component, show \`shadcn add <name> --diff\`. Third-party registries need the user's yes.`
  }
- **Compose.** Follow the \`shadcn\` skill in \`.claude/skills/shadcn/\`: forms are \`FieldGroup\` + \`Field\`, option sets are \`ToggleGroup\`, custom triggers use \`asChild\`, built-in variants before classes, \`className\` for layout only.
${
    ds
      ? `- **Theme.** The tokens in \`${config.mainCss}\` are the ${ds.name} theme as \`${ds.registry}/theme\` installed them, recorded in \`${THEME_BASE_FILE}\`; they are never edited here, and no local theme is connected. Dark mode is the \`dark\` class on \`<html>\`.`
      : `- **Theme.** The active theme is \`${config.theme ?? DEFAULT_THEME}\` (see \`.ards/config.json\`). \`${DEFAULT_THEME}\` is the tokens \`shadcn init\` wrote into \`${config.mainCss}\`, recorded in \`${THEME_BASE_FILE}\`; they are never edited in place. A custom theme is a separate folder in \`src/themes/<name>/\`, connected with \`theme.mjs connect\`. Dark mode is the \`dark\` class on \`<html>\`.`
  }
- [DESIGN.md](./DESIGN.md) — tokens and visual guidance; follow it.
- **Contracts.** Design changes are made with \`/ards-design\`; each flow has one contract, \`.ards/contracts/<id>.md\`: the whole flow the change builds, as scenarios. Changes made one after another form a batch on one branch, one commit per contract, and go out as one pull request with \`/ards-pr\`; the next batch stacks on the open ones, so the app always shows every change. \`/ards-code-review\` walks every scenario of every contract on the wired screen.
<!-- ards:end -->`;
}

function writeRules() {
  const block = rulesBlock();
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

// ---------- theme baseline and DESIGN.md ----------

function writeThemeBase() {
  const css = readFileSync(join(root, config.mainCss), "utf8");
  const tokens = tokensOf(css);
  const file = join(root, THEME_BASE_FILE);
  mkdirSync(dirname(file), { recursive: true });
  const theme = ds ? `${ds.registry}/theme@${ds.ref ?? "?"}` : DEFAULT_THEME;
  writeFileSync(file, `${JSON.stringify({ theme, source: config.mainCss, recordedAt: new Date().toISOString(), tokens }, null, 2)}\n`);
  return tokens;
}

const ROLES = [
  ["background", "Page canvas and primary text"],
  ["card", "Cards and non-floating containers"],
  ["popover", "Popovers, menus, dialogs"],
  ["primary", "Primary actions, selected states, active accents"],
  ["secondary", "Secondary actions"],
  ["muted", "Subdued surfaces; `text-muted-foreground` for supporting text"],
  ["accent", "Hover and highlighted items in menus and lists"],
  ["destructive", "Errors and destructive actions"],
];

function designGuide(tokens) {
  const light = tokens[":root"] ?? {};
  const dark = tokens[".dark"] ?? {};
  const components = readComponentsJson(root) ?? {};
  const pair = (name) => `\`${light[`--${name}`] ?? "—"}\` / \`${dark[`--${name}`] ?? "—"}\``;
  const rows = ROLES.map(([name, purpose]) => {
    const fg = light[`--${name}-foreground`] || name === "background" ? ` \`text-${name === "background" ? "foreground" : `${name}-foreground`}\`` : "";
    return `| \`bg-${name}\`${fg} | ${pair(name)} | ${purpose} |`;
  });
  return `---
name: shadcn/ui standard theme
style: "${components.style ?? "radix"}"
baseColor: "${components.tailwind?.baseColor ?? "neutral"}"
modes: [light, dark]
source: "${config.mainCss}"
---

# Design guide

The interface is built from shadcn/ui components (\`${uiLocation(root).dir}/\`) on the standard shadcn theme. The CSS in \`${config.mainCss}\` is the source of truth; this file explains it for designers and agents. ARDS regenerates the token table when the theme changes.

## Principles

- Compose screens from existing components before anything custom: settings = Tabs + Card + form fields; lists = Card or Table.
- Use built-in variants (\`variant="outline"\`, \`size="sm"\`) before classes. \`className\` is for layout (flex, gap, width), not for colours or typography of a component.
- One strong action per area (\`variant="default"\`); secondary actions \`outline\`, \`secondary\` or \`ghost\`; destructive actions \`destructive\`.
- Keep focus visible, every control labelled (\`FieldLabel\`), and dialogs titled.

## Colours

Semantic tokens only. Raw values are for design handoff; never put them in code. Dark mode is the \`dark\` class on \`<html>\`; never write \`dark:\` colour overrides.

| Utilities | Light / dark | Purpose |
| --- | --- | --- |
${rows.join("\n")}
| \`border-border\`, \`border-input\`, \`ring-ring\` | ${pair("border")} | Borders, field outlines, focus rings |

Charts use \`chart-1\` … \`chart-5\`; the sidebar has its own \`sidebar-*\` set.

## Shape and type

- Radius: \`--radius\` = \`${light["--radius"] ?? "—"}\`; components derive \`rounded-sm\` … \`rounded-4xl\` from it.
- Font: the theme's \`font-sans\` (and \`font-heading\` for headings). Headings and text are plain \`h1\`–\`h6\` and \`p\` with semantic classes, e.g. \`text-2xl font-semibold\`, \`text-sm text-muted-foreground\`.
- Spacing: Tailwind's scale with \`flex\` / \`grid\` and \`gap-*\`; no \`space-x-*\` / \`space-y-*\`.

## Components

- **Forms:** \`FieldGroup\` → \`Field\` → \`FieldLabel\` + control + \`FieldDescription\` / \`FieldError\`. Invalid: \`data-invalid\` on \`Field\`, \`aria-invalid\` on the control.
- **Pending actions:** \`Button\` with \`disabled\` and a \`Spinner\` (\`data-icon="inline-start"\`).
- **Feedback:** \`Alert\` for inline results, \`AlertDialog\` for confirmations, \`Sonner\` for toasts.
- **Overlays:** \`Dialog\`, \`Sheet\`, \`Drawer\`, \`Popover\`, \`DropdownMenu\`, \`Tooltip\` — always with a title; no manual \`z-index\`.
- **Icons:** the project's icon library (\`${components.iconLibrary ?? "lucide"}\`), inside buttons with \`data-icon\`.

## Do not

- Hand-write a control the ui folder has (button, input, select, dialog, table…).
- Use raw palette classes (\`bg-blue-600\`), hex or \`oklch()\` values, arbitrary values or \`!important\` in product code.
- Edit the standard tokens in \`${config.mainCss}\`; connect a theme instead.

## References

- Components: https://ui.shadcn.com/docs/components
- Theming: https://ui.shadcn.com/docs/theming
- CLI: https://ui.shadcn.com/docs/cli
`;
}

// ---------- setup ----------

function setup() {
  const done = [];
  const warnings = [];
  const base = flag("--base", DEFAULT_BASE);
  const preset = flag("--preset", DEFAULT_PRESET);

  if (!readComponentsJson(root)) {
    log(`Setting up shadcn/ui (${base}, preset ${preset})…`);
    const init = runPackage(root, pm, "shadcn@latest", ["init", "-b", base, "-p", preset, "-y"], { inherit: !asJson });
    if (init.status !== 0 || !readComponentsJson(root)) {
      console.error(`shadcn init failed. Check that the @/* alias is set in tsconfig and vite.config, then run again.\n${init.stderr}`);
      process.exit(2);
    }
    done.push(`shadcn init (-b ${base} -p ${preset})`);
  }

  if (!existsSync(join(root, SKILL_DIR, "SKILL.md"))) {
    log("Installing the shadcn agent skill…");
    const skill = runPackage(root, pm, "skills@latest", ["add", "shadcn/ui", "--skill", "shadcn", "-a", "claude-code", "-y"]);
    // Older skills CLIs have no --skill: install the package, then drop the skills ARDS does not use.
    if (!existsSync(join(root, SKILL_DIR, "SKILL.md"))) runPackage(root, pm, "skills@latest", ["add", "shadcn/ui", "-a", "claude-code", "-y"]);
    if (existsSync(join(root, ".claude", "skills", "migrate-radix-to-base"))) runPackage(root, pm, "skills@latest", ["remove", "migrate-radix-to-base", "-y"]);
    if (existsSync(join(root, SKILL_DIR, "SKILL.md"))) done.push(".claude/skills/shadcn");
    else warnings.push(`could not install the shadcn skill (${(skill.stderr || skill.stdout).trim().split("\n").pop()}); run: ${pm === "npm" ? "npx" : `${pm} dlx`} skills add shadcn/ui`);
  }

  const mcpFile = join(root, ".mcp.json");
  const hasMcp = () => {
    try {
      return Boolean(readJson(mcpFile).mcpServers?.shadcn);
    } catch {
      return false;
    }
  };
  if (!hasMcp()) {
    log("Configuring the shadcn MCP server…");
    shadcn(root, pm, ["mcp", "init", "--client", "claude"]);
    if (hasMcp()) done.push(".mcp.json (shadcn)");
    else warnings.push("could not write .mcp.json; add {\"mcpServers\":{\"shadcn\":{\"command\":\"npx\",\"args\":[\"shadcn@latest\",\"mcp\"]}}}");
  }

  let tokens;
  if (!existsSync(join(root, THEME_BASE_FILE)) || flags.includes("--rebase-theme")) {
    tokens = writeThemeBase();
    done.push(THEME_BASE_FILE);
  } else tokens = readJson(join(root, THEME_BASE_FILE)).tokens;

  if (!existsSync(join(root, "DESIGN.md"))) {
    writeFileSync(join(root, "DESIGN.md"), designGuide(tokens));
    done.push("DESIGN.md");
  }
  const rulesIn = writeRules();
  return { done, rulesIn, warnings, status: status() };
}

// ---------- status ----------

function status() {
  const components = readComponentsJson(root);
  const info = components ? shadcnInfo(root, pm) : null;
  let mcp = false;
  try {
    mcp = Boolean(readJson(join(root, ".mcp.json")).mcpServers?.shadcn);
  } catch {}
  const rulesFile = ["CLAUDE.md", "AGENTS.md"].map((name) => join(root, name)).find((file) => existsSync(file) && readFileSync(file, "utf8").includes("<!-- ards:start"));
  const rulesCurrent = Boolean(rulesFile && readFileSync(rulesFile, "utf8").includes(rulesBlock()));
  const state = {
    configured: Boolean(components),
    base: info?.config?.base ?? components?.style?.split("-")[0] ?? null,
    style: components?.style ?? null,
    iconLibrary: components?.iconLibrary ?? null,
    ui: uiLocation(root).dir,
    components: info?.components ?? installedComponents(root),
    skill: existsSync(join(root, SKILL_DIR, "SKILL.md")),
    mcp,
    themeBase: existsSync(join(root, THEME_BASE_FILE)),
    rules: rulesCurrent,
  };
  state.ok = state.configured && state.skill && state.mcp && state.themeBase && state.rules;
  return state;
}

if (command === "setup") {
  const result = setup();
  if (asJson) console.log(JSON.stringify(result, null, 2));
  else {
    console.log(`shadcn/ui is set up${result.done.length ? `: ${result.done.join(", ")}` : " (nothing to do)"}.`);
    console.log(`  rules written to ${result.rulesIn.join(", ")}`);
    for (const warning of result.warnings) console.log(`  WARNING: ${warning}`);
    console.log("  Restart Claude Code and check /mcp for the shadcn server.");
  }
  process.exit(result.warnings.length ? 1 : 0);
}

if (command === "rules") {
  console.log(`ARDS rules block written to ${writeRules().join(", ")}.`);
  process.exit(0);
}

if (command === "status") {
  const state = status();
  if (asJson) console.log(JSON.stringify(state, null, 2));
  else {
    if (!state.configured) console.log("shadcn/ui is not set up here (no components.json). Run /ards-init.");
    else {
      console.log(`shadcn/ui ${state.style} (base ${state.base}, icons ${state.iconLibrary}); components in ${state.ui}/: ${state.components.join(", ") || "none yet"}`);
      console.log(`  skill ${state.skill ? "yes" : "MISSING"}, MCP ${state.mcp ? "yes" : "MISSING"}, theme baseline ${state.themeBase ? "yes" : "MISSING"}, rules block ${state.rules ? "current" : "OUT OF DATE"}`);
      if (!state.ok) console.log(state.skill && state.mcp && state.themeBase ? "  Run: shadcn-kit.mjs rules" : "  Run: shadcn-kit.mjs setup");
    }
  }
  process.exit(state.ok ? 0 : 1);
}

console.error("Usage: shadcn-kit.mjs setup [--base radix] [--preset nova] [--rebase-theme] | status [--json] | rules");
process.exit(2);
