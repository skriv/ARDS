#!/usr/bin/env node
// Connects or disconnects a custom theme. The standard HeroUI theme is the default;
// a custom theme is a separate folder, src/themes/<name>/, in HeroUI's documented layout
// (index.css, variables.css, components/), and is switched on by one import and the
// data-theme attribute on <html>.
// Usage: node theme.mjs status
//        node theme.mjs connect <name> [--from <folder>]
//        node theme.mjs disconnect
import { cpSync, existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { loadConfig, requireProjectRoot, walkFiles } from "./lib/common.mjs";

const [command = "status", ...rest] = process.argv.slice(2);
const root = requireProjectRoot();
const config = loadConfig(root);
const configFile = join(root, ".ards", "config.json");
const themesDir = join(root, "src", "themes");
const mainCss = join(root, config.mainCss);
const htmlFiles = ["index.html"].map((name) => join(root, name)).filter(existsSync);
const IMPORT = /^@import\s+["'][^"']*themes\/[^"']+\/index\.css["'];?[ \t]*\n?/gm;

const fail = (message) => {
  console.error(message);
  process.exit(2);
};
const localThemes = () => (existsSync(themesDir) ? readdirSync(themesDir).filter((name) => statSync(join(themesDir, name)).isDirectory()) : []);
const saveConfig = (changes) => writeFileSync(configFile, `${JSON.stringify({ ...config, ...changes }, null, 2)}\n`);

function setHtmlTheme(value) {
  for (const file of htmlFiles) {
    const html = readFileSync(file, "utf8");
    const next = /<html[^>]*\sdata-theme=/.test(html)
      ? html.replace(/(<html[^>]*\sdata-theme=)"[^"]*"/, `$1"${value}"`)
      : html.replace(/<html/, `<html data-theme="${value}"`);
    writeFileSync(file, next);
  }
}

function setImport(line) {
  let css = readFileSync(mainCss, "utf8").replace(IMPORT, "");
  if (line) {
    const anchor = /@import\s+["']@heroui\/styles["'];?[ \t]*\n?/;
    if (!anchor.test(css)) fail(`${config.mainCss} does not import "@heroui/styles"; run /ards-init first.`);
    css = css.replace(anchor, (found) => `${found.endsWith("\n") ? found : `${found}\n`}${line}\n`);
  }
  writeFileSync(mainCss, css);
}

if (command === "status") {
  console.log(`Active theme: ${config.theme ?? "heroui-default"}${config.themeAttribute ? ` (data-theme="${config.themeAttribute}")` : ""}`);
  console.log(`Themes in src/themes/: ${localThemes().join(", ") || "none"}`);
  console.log("Standard theme and Theme Builder presets for reference: .ards/heroui/themes/");
  process.exit(0);
}

if (command === "connect") {
  const name = rest.find((arg) => !arg.startsWith("--"));
  const fromAt = rest.indexOf("--from");
  const from = fromAt >= 0 ? resolve(process.cwd(), rest[fromAt + 1]) : null;
  if (!name || !/^[a-z][a-z0-9-]*$/.test(name) || name === rest[fromAt + 1]) fail("Usage: theme.mjs connect <name> [--from <folder>]   (name in kebab-case)");
  if (name === "heroui-default") fail('"heroui-default" is the standard theme; use "theme.mjs disconnect" to go back to it.');

  const folder = join(themesDir, name);
  if (from) {
    if (!existsSync(join(from, "index.css"))) fail(`${from} has no index.css; a theme folder needs index.css, variables.css and components/.`);
    if (existsSync(folder)) fail(`src/themes/${name}/ already exists. Remove it first, or connect it without --from.`);
    cpSync(from, folder, { recursive: true });
  }
  if (!existsSync(join(folder, "index.css"))) fail(`src/themes/${name}/index.css not found. Create the theme there, or pass --from <folder>.`);

  // Which data-theme value switches it on: <name>-light, <name>, or the first one it declares.
  const declared = new Set();
  for (const rel of walkFiles(folder, (file) => file.endsWith(".css"))) {
    for (const match of readFileSync(join(folder, rel), "utf8").matchAll(/\[data-theme=["']([^"']+)["']\]/g)) declared.add(match[1]);
  }
  const attribute = [`${name}-light`, name].find((value) => declared.has(value)) ?? [...declared][0];
  if (!attribute) fail(`The theme declares no [data-theme="…"] selector, so it cannot be switched on. See .ards/heroui/docs/guides/theming-for-agents.md.`);

  const importPath = relative(dirname(mainCss), join(folder, "index.css")).split(sep).join("/");
  setImport(`@import "${importPath.startsWith(".") ? importPath : `./${importPath}`}";`);
  setHtmlTheme(attribute);
  saveConfig({ theme: name, themeAttribute: attribute });

  console.log(`Theme "${name}" is connected (data-theme="${attribute}"${declared.has(`${name}-dark`) ? `, dark variant "${name}-dark"` : ""}).`);
  console.log("Next, as /ards-design does: write a theme contract and update DESIGN.md.");
  process.exit(0);
}

if (command === "disconnect") {
  setImport(null);
  setHtmlTheme("light");
  const { themeAttribute, ...restConfig } = config;
  writeFileSync(configFile, `${JSON.stringify({ ...restConfig, theme: "heroui-default" }, null, 2)}\n`);
  console.log("Back on the standard HeroUI theme. The theme folder in src/themes/ was left in place.");
  console.log("Next: write a theme contract.");
  process.exit(0);
}

fail("Usage: theme.mjs status | connect <name> [--from <folder>] | disconnect");
