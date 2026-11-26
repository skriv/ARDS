#!/usr/bin/env node
// Connects or disconnects a custom theme. The standard theme is the tokens `shadcn init`
// wrote into the main CSS (recorded in .ards/theme.base.json); they are never edited in place.
// A custom theme is a separate folder, src/themes/<name>/index.css, that overrides the
// tokens for light (`html:root`) and dark (`html.dark`) and is switched on by one import.
// The selectors are one step more specific than the standard `:root` / `.dark`, so the
// theme wins whatever the order of the CSS.
// Usage: node theme.mjs status
//        node theme.mjs connect <name> [--from <folder>]
//        node theme.mjs disconnect
import { cpSync, existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { loadConfig, readJson, requireProjectRoot, walkFiles } from "./lib/common.mjs";
import { DEFAULT_THEME, THEME_BASE_FILE, designSystem, diffTokens, tokensOf } from "./lib/shadcn.mjs";

const [command = "status", ...rest] = process.argv.slice(2);
const root = requireProjectRoot();
const config = loadConfig(root);
const configFile = join(root, ".ards", "config.json");
const themesDir = join(root, "src", "themes");
const mainCss = join(root, config.mainCss);
const IMPORT = /^@import\s+["'][^"']*themes\/[^"']+\/index\.css["'];?[ \t]*\n?/gm;

const fail = (message) => {
  console.error(message);
  process.exit(2);
};
const localThemes = () => (existsSync(themesDir) ? readdirSync(themesDir).filter((name) => statSync(join(themesDir, name)).isDirectory()) : []);
const saveConfig = (changes) => {
  const { themeAttribute, ...current } = config;
  writeFileSync(configFile, `${JSON.stringify({ ...current, ...changes }, null, 2)}\n`);
};

/** Puts the theme import right after the last @import of the main CSS (imports must come first). */
function setImport(line) {
  let css = readFileSync(mainCss, "utf8").replace(IMPORT, "");
  if (line) {
    const imports = [...css.matchAll(/^@import\s+[^;]+;[ \t]*\n?/gm)];
    if (!imports.some((match) => /shadcn\/tailwind\.css/.test(match[0]))) fail(`${config.mainCss} does not import "shadcn/tailwind.css"; run /ards-init first.`);
    const last = imports[imports.length - 1];
    const at = last.index + last[0].length;
    css = `${css.slice(0, at)}${last[0].endsWith("\n") ? "" : "\n"}${line}\n${css.slice(at)}`;
  }
  writeFileSync(mainCss, css);
}

const ds = designSystem(root, config);

if (command === "status") {
  if (ds) console.log(`Theme: ${ds.name} (${ds.registry}/theme at ${ds.ref ?? "?"}). It is changed in ${ds.repo ?? "the design-system repo"}, not here.`);
  else console.log(`Active theme: ${config.theme ?? DEFAULT_THEME}`);
  console.log(`Themes in src/themes/: ${localThemes().join(", ") || "none"}`);
  if (existsSync(join(root, THEME_BASE_FILE))) {
    const changes = diffTokens(readJson(join(root, THEME_BASE_FILE)).tokens, tokensOf(readFileSync(mainCss, "utf8")));
    console.log(changes.length ? `The main CSS changes ${changes.length} standard token(s); move them into a theme folder.` : `Standard tokens unchanged (${THEME_BASE_FILE}).`);
  } else console.log(`No ${THEME_BASE_FILE}; run shadcn-kit.mjs setup.`);
  process.exit(0);
}

if (ds && (command === "connect" || command === "disconnect")) {
  fail(
    `This project takes its theme from ${ds.name} (${ds.registry}/theme at ${ds.ref ?? "?"}); a local theme cannot be connected.\n` +
      `To change the look, change src/theme.css in ${ds.repo ?? "the design-system repo"} through a pull request; after its release, /ards-update brings it here.`,
  );
}

if (command === "connect") {
  const name = rest.find((arg) => !arg.startsWith("--"));
  const fromAt = rest.indexOf("--from");
  const from = fromAt >= 0 ? resolve(process.cwd(), rest[fromAt + 1]) : null;
  if (!name || !/^[a-z][a-z0-9-]*$/.test(name) || (fromAt >= 0 && name === rest[fromAt + 1])) fail("Usage: theme.mjs connect <name> [--from <folder>]   (name in kebab-case)");
  if (name === DEFAULT_THEME) fail(`"${DEFAULT_THEME}" is the standard theme; use "theme.mjs disconnect" to go back to it.`);

  const folder = join(themesDir, name);
  if (from) {
    if (!existsSync(join(from, "index.css"))) fail(`${from} has no index.css; a theme folder needs an index.css with html:root and html.dark token overrides.`);
    if (existsSync(folder)) fail(`src/themes/${name}/ already exists. Remove it first, or connect it without --from.`);
    cpSync(from, folder, { recursive: true });
  }
  if (!existsSync(join(folder, "index.css"))) fail(`src/themes/${name}/index.css not found. Create the theme there, or pass --from <folder>.`);

  const selectors = new Set();
  for (const rel of walkFiles(folder, (file) => file.endsWith(".css"))) for (const selector of Object.keys(tokensOf(readFileSync(join(folder, rel), "utf8")))) selectors.add(selector);
  if (!selectors.has("html:root") && !selectors.has("html.dark")) {
    fail(`The theme overrides no tokens under "html:root" or "html.dark" (found: ${[...selectors].join(", ") || "none"}). Use those selectors so the theme wins over the standard :root and .dark.`);
  }

  const importPath = relative(dirname(mainCss), join(folder, "index.css")).split(sep).join("/");
  setImport(`@import "${importPath.startsWith(".") ? importPath : `./${importPath}`}";`);
  saveConfig({ theme: name });
  console.log(`Theme "${name}" is connected${selectors.has("html.dark") ? " (light and dark)" : " (light only: dark keeps the standard tokens)"}.`);
  console.log("Next, as /ards-design does: write a theme contract and update DESIGN.md.");
  process.exit(0);
}

if (command === "disconnect") {
  setImport(null);
  saveConfig({ theme: DEFAULT_THEME });
  console.log("Back on the standard shadcn/ui theme. The theme folder in src/themes/ was left in place.");
  console.log("Next: write a theme contract.");
  process.exit(0);
}

fail("Usage: theme.mjs status | connect <name> [--from <folder>] | disconnect");
