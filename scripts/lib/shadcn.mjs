// shadcn/ui in a project: its config (components.json), where its components live,
// its CLI and its theme tokens. Shared by the ARDS scripts and the session hook.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { installedVersion } from "./common.mjs";

/** The base ARDS sets up: Radix primitives (components use `asChild`). */
export const DEFAULT_BASE = "radix";
export const DEFAULT_PRESET = "nova";
/** The standard theme: the tokens `shadcn init` wrote, recorded in .ards/theme.base.json. */
export const DEFAULT_THEME = "shadcn-default";
export const THEME_BASE_FILE = join(".ards", "theme.base.json");

const ICON_PACKAGES = {
  lucide: ["lucide-react"],
  tabler: ["@tabler/icons-react"],
  hugeicons: ["@hugeicons/react", "@hugeicons/core-free-icons"],
  phosphor: ["@phosphor-icons/react"],
  remixicon: ["@remixicon/react"],
  radix: ["@radix-ui/react-icons"],
};

export function readComponentsJson(root) {
  try {
    return JSON.parse(readFileSync(join(root, "components.json"), "utf8"));
  } catch {
    return null;
  }
}

/** Icon packages the project may import directly (from components.json iconLibrary). */
export function iconPackages(root) {
  return ICON_PACKAGES[readComponentsJson(root)?.iconLibrary ?? "lucide"] ?? [];
}

const stripJsonComments = (text) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'])\/\/.*$/gm, "$1").replace(/,(\s*[}\]])/g, "$1");

/** `paths` of the project's tsconfig files: { "@/*": ["./src/*"] }. */
export function tsPaths(root) {
  const paths = {};
  for (const name of ["tsconfig.json", "tsconfig.app.json"]) {
    try {
      Object.assign(paths, JSON.parse(stripJsonComments(readFileSync(join(root, name), "utf8"))).compilerOptions?.paths ?? {});
    } catch {}
  }
  return paths;
}

/** An import alias such as "@/components/ui" as a project-relative folder, e.g. "src/components/ui". */
export function aliasToPath(root, alias) {
  for (const [key, targets] of Object.entries(tsPaths(root))) {
    const prefix = key.replace(/\*$/, "");
    if (prefix && alias.startsWith(prefix) && targets?.[0]) {
      return `${targets[0].replace(/\*$/, "")}${alias.slice(prefix.length)}`.replace(/^\.\//, "").replace(/\/+$/, "");
    }
  }
  return alias.replace(/^@\//, "src/");
}

/** Import alias of the shadcn components ("@/components/ui") and their folder ("src/components/ui"). */
export function uiLocation(root) {
  const alias = readComponentsJson(root)?.aliases?.ui ?? "@/components/ui";
  return { alias, dir: aliasToPath(root, alias) };
}

/** shadcn components installed in the project: the file names in the ui folder, without extension. */
export function installedComponents(root) {
  const dir = join(root, uiLocation(root).dir);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => /\.(tsx|jsx)$/.test(name))
    .map((name) => name.replace(/\.(tsx|jsx)$/, ""))
    .sort();
}

/** The shadcn component a module specifier points to, or null: "@/components/ui/button" -> "button". */
export function componentOfImport(source, ui) {
  if (source.startsWith(`${ui.alias}/`)) return source.slice(ui.alias.length + 1).split("/")[0];
  const match = source.match(/(?:^|\/)components\/ui\/([a-z0-9-]+)$/);
  return match ? match[1] : null;
}

/** The package runner for the project's package manager. */
export function runner(packageManager = "npm") {
  return { pnpm: ["pnpm", "dlx"], yarn: ["yarn", "dlx"], bun: ["bunx", "--bun"] }[packageManager] ?? ["npx", "--yes"];
}

/** The shadcn CLI pinned to the version installed in the project (else the latest). */
export function shadcnSpec(root) {
  const version = installedVersion(root, "shadcn");
  return version ? `shadcn@${version}` : "shadcn@latest";
}

/** Runs a package from the registry through the project's runner. Never interactive. */
export function runPackage(root, packageManager, spec, args, { inherit = false, timeout = 300000 } = {}) {
  const [command, ...pre] = runner(packageManager);
  const result = spawnSync(command, [...pre, spec, ...args], {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", inherit ? "inherit" : "pipe", inherit ? "inherit" : "pipe"],
    timeout,
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, CI: process.env.CI ?? "1" },
  });
  return { status: result.status, stdout: result.stdout ?? "", stderr: result.stderr ?? "", error: result.error };
}

export const shadcn = (root, packageManager, args, options) => runPackage(root, packageManager, shadcnSpec(root), args, options);

/** `shadcn info --json`, or null when the CLI cannot answer. */
export function shadcnInfo(root, packageManager) {
  const run = shadcn(root, packageManager, ["info", "--json"], { timeout: 120000 });
  const start = run.stdout.indexOf("{");
  if (run.status !== 0 || start < 0) return null;
  try {
    return JSON.parse(run.stdout.slice(start));
  } catch {
    return null;
  }
}

/**
 * Theme tokens of a CSS text: { ":root": { "--primary": "oklch(…)" }, ".dark": {…}, … }.
 * Only plain rule blocks that declare custom properties; @theme inline is left out.
 */
export function tokensOf(css) {
  const blocks = {};
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const pattern = /([^{}]+)\{([^{}]*)\}/g;
  let match;
  while ((match = pattern.exec(text))) {
    const selector = match[1].split(";").pop().trim().replace(/\s+/g, " ");
    if (!selector || selector.startsWith("@")) continue;
    for (const declaration of match[2].split(";")) {
      const at = declaration.indexOf(":");
      const name = declaration.slice(0, at).trim();
      if (at > 0 && name.startsWith("--")) (blocks[selector] ??= {})[name] = declaration.slice(at + 1).trim().replace(/\s+/g, " ");
    }
  }
  return blocks;
}

// ---------- a company design system (a shadcn registry the project installs from) ----------
//
// .ards/config.json:  "designSystem": { "name": "…", "registry": "@newo", "repo": "owner/name" }
// components.json:    "registries": { "@newo": { "url": "…/{name}.json", "params": { "ref": "v0.1.0" }, "headers": {…} } }
// When both are set, the theme and every component come from that registry, pinned to `ref`:
// the project never edits them; a style change is a pull request to the design-system repo.

/** The project's design system, or null when components come from the official shadcn registry. */
export function designSystem(root, config) {
  const ds = config?.designSystem;
  if (!ds?.registry) return null;
  const entry = readComponentsJson(root)?.registries?.[ds.registry];
  if (!entry) return null;
  const settings = typeof entry === "string" ? { url: entry } : entry;
  const tokenVars = [...JSON.stringify(settings.headers ?? {}).matchAll(/\$\{(\w+)\}/g)].map((m) => m[1]);
  return {
    name: ds.name ?? ds.registry,
    registry: ds.registry,
    repo: ds.repo ?? null,
    ref: settings.params?.ref ?? null,
    tokenVars,
    missingVars: tokenVars.filter((name) => !process.env[name]),
  };
}

/** Files the design system installed (written by `shadcn-update.mjs apply --ds`). */
export const DS_FILES = join(".ards", "design-system.json");

/** Project-relative paths the design system installed, as a Set (empty without a design system). */
export function designSystemFiles(root) {
  try {
    return new Set(JSON.parse(readFileSync(join(root, DS_FILES), "utf8")).files ?? []);
  } catch {
    return new Set();
  }
}

/** The registry address of an item: "button" or, with a design system, "@newo/button". */
export const itemAddress = (ds, name) => (ds ? `${ds.registry}/${name}` : name);

/** Release tags (vX.Y.Z) of the design-system repo, newest first, read with the registry's token. */
export async function designSystemTags(ds) {
  if (!ds?.repo) return { tags: [], error: "no repo in .ards/config.json designSystem" };
  const token = ds.tokenVars.map((name) => process.env[name]).find(Boolean);
  try {
    const response = await fetch(`https://api.github.com/repos/${ds.repo}/tags?per_page=100`, {
      headers: { Accept: "application/vnd.github+json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return { tags: [], error: `GitHub answered ${response.status}` };
    const key = (tag) => tag.slice(1).split(".").map(Number);
    const tags = (await response.json())
      .map((tag) => tag.name)
      .filter((name) => /^v\d+\.\d+\.\d+$/.test(name))
      .sort((a, b) => {
        const [x, y] = [key(a), key(b)];
        return y[0] - x[0] || y[1] - x[1] || y[2] - x[2];
      });
    return { tags, error: null };
  } catch (error) {
    return { tags: [], error: error.message };
  }
}

/** Differences between two token maps: [{ selector, token, from, to }]. */
export function diffTokens(before = {}, after = {}) {
  const out = [];
  for (const selector of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const [a, b] = [before[selector] ?? {}, after[selector] ?? {}];
    for (const token of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (a[token] !== b[token]) out.push({ selector, token, from: a[token] ?? null, to: b[token] ?? null });
    }
  }
  return out;
}
