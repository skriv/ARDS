#!/usr/bin/env node
// Compares the code with its design contracts without running it.
// Usage: node static-check.mjs [contract-id ...] [--phase design|review] [--json]
//   design: the designer has just made the change; developer slots may still be empty.
//   review: the developer has wired the logic; every required slot must be bound.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { parse } from "./vendor/babel-parser.mjs";
import {
  git,
  loadConfig,
  loadRole,
  matchesAny,
  readJson,
  report,
  requireProjectRoot,
  selectContracts,
  sha256,
  themeFiles,
  walkFiles,
} from "./lib/common.mjs";

const args = process.argv.slice(2);
const asJson = args.includes("--json");
const phaseArg = args.indexOf("--phase");
const phase = phaseArg >= 0 ? args[phaseArg + 1] : "review";
const ids = args.filter((arg, i) => !arg.startsWith("--") && args[i - 1] !== "--phase");

const root = requireProjectRoot();
const config = loadConfig(root);
const role = loadRole(root);

// ---------- AST helpers ----------

function parseFile(relPath) {
  const code = readFileSync(join(root, relPath), "utf8");
  return parse(code, { sourceType: "module", plugins: ["typescript", "jsx"], errorRecovery: true });
}

function walk(node, visit) {
  if (!node || typeof node.type !== "string") return;
  visit(node);
  for (const key of Object.keys(node)) {
    if (key === "loc") continue;
    const child = node[key];
    if (Array.isArray(child)) child.forEach((item) => walk(item, visit));
    else if (child && typeof child === "object") walk(child, visit);
  }
}

const jsxName = (name) =>
  name.type === "JSXMemberExpression" ? `${jsxName(name.object)}.${name.property.name}` : name.name;

function attributes(element) {
  const map = new Map();
  for (const attr of element.openingElement.attributes) {
    if (attr.type === "JSXAttribute") map.set(attr.name.name, attr);
  }
  return map;
}

const hasSpread = (element) => element.openingElement.attributes.some((attr) => attr.type === "JSXSpreadAttribute");

/** A literal attribute value, or the marker NOT_LITERAL for an expression. */
const NOT_LITERAL = Symbol("expression");
function literalValue(attr) {
  if (attr.value === null) return true;
  if (attr.value.type === "StringLiteral") return attr.value.value;
  if (attr.value.type !== "JSXExpressionContainer") return NOT_LITERAL;
  const expr = attr.value.expression;
  if (["StringLiteral", "NumericLiteral", "BooleanLiteral"].includes(expr.type)) return expr.value;
  if (expr.type === "NullLiteral") return null;
  if (expr.type === "TemplateLiteral" && expr.expressions.length === 0) return expr.quasis[0].value.cooked;
  return NOT_LITERAL;
}

/** Why an attribute does not count as real wiring, or null when it does. */
function placeholderReason(attr, kind) {
  if (!attr) return "is not passed";
  const value = literalValue(attr);
  if (value !== NOT_LITERAL) {
    if (kind === "data" && typeof value === "string" && value.trim() !== "") return null;
    return `is the constant ${JSON.stringify(value)}`;
  }
  const expr = attr.value.expression;
  if (expr.type === "Identifier" && expr.name === "undefined") return "is undefined";
  if (expr.type === "ArrowFunctionExpression" || expr.type === "FunctionExpression") {
    if (expr.body.type === "BlockStatement" && expr.body.body.length === 0) return "is an empty function";
    const calls = [];
    walk(expr.body, (node) => {
      if (node.type === "CallExpression") calls.push(node);
    });
    const onlyLogs =
      calls.length > 0 &&
      calls.every((call) => call.callee.type === "MemberExpression" && call.callee.object.name === "console");
    if (onlyLogs) return "only logs to the console";
  }
  return null;
}

function imports(ast) {
  const map = new Map(); // local name -> source
  for (const node of ast.program.body) {
    if (node.type !== "ImportDeclaration") continue;
    for (const spec of node.specifiers) map.set(spec.local.name, node.source.value);
  }
  return map;
}

function findElements(ast, test) {
  const found = [];
  walk(ast.program, (node) => {
    if (node.type === "JSXElement" && test(node)) found.push(node);
  });
  return found;
}

const textOf = (element) =>
  element.children.every((child) => child.type === "JSXText")
    ? element.children.map((child) => child.value).join("").replace(/\s+/g, " ").trim()
    : null;

// ---------- Checks ----------

// Raw values are looked for in every string of the component file; class-only
// patterns are looked for in className values, so ordinary label text is left alone.
const RAW_VALUES = [
  [/#[0-9a-fA-F]{3,8}\b/, "a hex colour"],
  [/\b(?:rgba?|hsla?|oklch|oklab)\(/, "a raw colour function"],
  [/!important/, "!important"],
];
const RAW_CLASSES = [
  [/(?:^|\s)!\w[\w-]*|\b[\w:-]+!(?=\s|$)/, "a Tailwind important modifier"],
  [/\b[\w:-]+-\[[^\]]+\]/, "a Tailwind arbitrary value"],
];

function checkContract(file) {
  const contract = readJson(file);
  const checks = [];
  const add = (id, status, message, extra = {}) => checks.push({ id, status, message, ...extra });
  const invariant = (name) => (contract.invariants ?? []).includes(name);

  if (contract.kind === "theme") {
    add("theme-contract", "pass", "theme change; the theme lock check below covers its files");
    return { contract, checks };
  }

  const targetFile = contract.target.file;
  if (!existsSync(join(root, targetFile))) {
    add("target-file", "fail", "the target file no longer exists", { file: targetFile });
    return { contract, checks };
  }
  const ast = parseFile(targetFile);
  const anchored = findElements(ast, (el) => {
    const attr = attributes(el).get("data-ards-id");
    return attr && literalValue(attr) === contract.target.anchor;
  });

  if (anchored.length !== 1) {
    add(
      "anchor",
      "fail",
      anchored.length === 0
        ? `no element carries data-ards-id="${contract.target.anchor}"`
        : `data-ards-id="${contract.target.anchor}" appears ${anchored.length} times`,
      { file: targetFile },
    );
    return { contract, checks };
  }
  const element = anchored[0];
  const line = element.loc.start.line;
  const here = { file: targetFile, line };
  add("anchor", "pass", `found the element with data-ards-id="${contract.target.anchor}"`, here);

  // The component itself.
  const name = jsxName(element.openingElement.name);
  const rootName = name.split(".")[0];
  const source = imports(ast).get(rootName);
  if (name !== contract.component.name) {
    add("component", "fail", `expected <${contract.component.name}>, found <${name}>`, here);
  } else if (invariant("heroui-import-only") && source !== contract.component.import && !source?.startsWith(`${contract.component.import}/`)) {
    add("component", "fail", `<${name}> must be imported from ${contract.component.import}, found ${source ?? "no import"}`, here);
  } else {
    add("component", "pass", `<${name}> from ${source}`, here);
  }

  // Locked props.
  const attrs = attributes(element);
  if (hasSpread(element)) {
    add("no-spread", "fail", "props are spread onto the element, so locked props can be overridden", here);
  }
  for (const [prop, expected] of Object.entries(contract.component.lockedProps)) {
    const attr = attrs.get(prop);
    const actual = attr ? literalValue(attr) : undefined;
    if (actual === expected) add(`locked:${prop}`, "pass", `${prop} = ${JSON.stringify(expected)}`, here);
    else {
      const shown = actual === undefined ? "missing" : actual === NOT_LITERAL ? "a computed value" : JSON.stringify(actual);
      add(`locked:${prop}`, "fail", `${prop} must be ${JSON.stringify(expected)}, found ${shown}`, here);
    }
  }
  if (contract.component.children !== undefined) {
    const text = textOf(element);
    add(
      "locked:children",
      text === contract.component.children ? "pass" : "fail",
      text === contract.component.children
        ? `label is "${text}"`
        : `label must be "${contract.component.children}", found ${text === null ? "computed content" : `"${text}"`}`,
      here,
    );
  }

  // Invariants: do not break HeroUI.
  if (invariant("no-inline-style")) {
    add("no-inline-style", attrs.has("style") ? "fail" : "pass", attrs.has("style") ? "inline style on a HeroUI component" : "no inline style", here);
  }
  if (invariant("no-class-override")) {
    const classAttr = attrs.get("className");
    const actual = classAttr ? literalValue(classAttr) : undefined;
    const expected = contract.component.className;
    const ok = actual === expected;
    add(
      "no-class-override",
      ok ? "pass" : "fail",
      ok
        ? expected ? `className is the contracted "${expected}"` : "no className override"
        : `className must be ${expected ? `"${expected}"` : "absent"}, found ${actual === NOT_LITERAL ? "a computed value" : actual === undefined ? "none" : `"${actual}"`}`,
      here,
    );
  }
  if (invariant("no-hardcoded-values")) {
    const hits = [];
    const scan = (node, patterns) => {
      const text = node.type === "StringLiteral" ? node.value : node.type === "TemplateElement" ? node.value.raw : null;
      if (text === null) return;
      for (const [pattern, label] of patterns) {
        if (pattern.test(text)) hits.push({ label, line: node.loc.start.line });
      }
    };
    walk(ast.program, (node) => {
      scan(node, RAW_VALUES);
      if (node.type === "JSXAttribute" && (node.name.name === "className" || node.name.name === "class")) {
        walk(node.value, (inner) => scan(inner, RAW_CLASSES));
      }
    });
    if (hits.length === 0) add("no-hardcoded-values", "pass", "only tokens and utilities, no raw values", { file: targetFile });
    for (const hit of hits) add("no-hardcoded-values", "fail", `${hit.label} is hardcoded`, { file: targetFile, line: hit.line });
  }
  if (invariant("no-bem-override-outside-theme")) {
    const block = contract.component.name.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();
    const selector = new RegExp(`\\.${block}(?:--|__|[\\s{:.,>])`);
    const offenders = walkFiles(root, (rel) => rel.endsWith(".css") && !matchesAny(rel, config.themePaths ?? [])).filter((rel) =>
      selector.test(readFileSync(join(root, rel), "utf8")),
    );
    if (offenders.length === 0) add("no-bem-override-outside-theme", "pass", `.${block} is not restyled outside the theme files`);
    for (const rel of offenders) add("no-bem-override-outside-theme", "fail", `.${block} is restyled outside the theme files`, { file: rel });
  }

  // Slots the developer owns.
  const exported = contract.target.export;
  const usedIn = contract.target.usedIn ?? [];
  for (const slot of contract.ownership.open) {
    const required = slot.required !== false;
    const onElement = attrs.get(slot.prop);
    if (!onElement) {
      add(`slot:${slot.prop}`, required ? "fail" : "warn", `${slot.prop} is no longer on <${name}>`, here);
      continue;
    }
    if (!exported || usedIn.length === 0) {
      // The element lives directly in the screen: its own value is the wiring.
      const reason = placeholderReason(onElement, slot.kind);
      if (!reason) add(`slot:${slot.prop}`, "pass", `${slot.prop} is wired`, here);
      else if (phase === "design") add(`slot:${slot.prop}`, "skip", `${slot.prop} ${reason} — for the developer to wire`, here);
      else add(`slot:${slot.prop}`, required ? "fail" : "warn", `${slot.prop} ${reason}`, here);
      continue;
    }
    if (literalValue(onElement) !== NOT_LITERAL) {
      add(`slot:${slot.prop}`, "fail", `${slot.prop} must be forwarded from the props of ${exported}, found a constant`, here);
      continue;
    }
    for (const screen of usedIn) {
      if (!existsSync(join(root, screen))) {
        add(`slot:${slot.prop}`, "fail", "the screen that uses the component no longer exists", { file: screen });
        continue;
      }
      const screenAst = parseFile(screen);
      const usages = findElements(screenAst, (el) => jsxName(el.openingElement.name) === exported);
      if (usages.length === 0) {
        add(`slot:${slot.prop}`, "fail", `<${exported}> is no longer used here`, { file: screen });
        continue;
      }
      for (const usage of usages) {
        const where = { file: screen, line: usage.loc.start.line };
        const reason = placeholderReason(attributes(usage).get(slot.prop), slot.kind);
        if (!reason || (hasSpread(usage) && reason === "is not passed")) add(`slot:${slot.prop}`, "pass", `${slot.prop} is wired`, where);
        else if (phase === "design") add(`slot:${slot.prop}`, "skip", `${slot.prop} ${reason} — for the developer to wire`, where);
        else add(`slot:${slot.prop}`, required ? "fail" : "warn", `${slot.prop} ${reason}`, where);
      }
    }
  }

  // The preview must render the real component, not a copy.
  const previewRel = `.ards/previews/${contract.id}.preview.tsx`;
  if (!existsSync(join(root, previewRel))) {
    add("preview", "fail", "the state preview is missing", { file: previewRel });
  } else {
    const previewAst = parseFile(previewRel);
    const wanted = resolve(root, targetFile).replace(/\.(tsx|ts|jsx|js)$/, "");
    const importsTarget = [...imports(previewAst).values()].some(
      (src) => src.startsWith(".") && resolve(root, dirname(previewRel), src).replace(/\.(tsx|ts|jsx|js)$/, "") === wanted,
    );
    add("preview", importsTarget ? "pass" : "fail", importsTarget ? "the preview renders the real component" : `the preview must import ${targetFile}`, { file: previewRel });
  }

  // Nobody but a designer may change the contract, its preview or its baselines.
  checks.push(...authorship([file, join(root, previewRel), join(root, ".ards", "baselines", contract.id)], `contract:${contract.id}`));

  return { contract, checks };
}

/** Designer-owned paths: committed only by designers, and no local edits by a developer. */
function authorship(paths, label) {
  const out = [];
  const rels = paths.filter((path) => existsSync(path)).map((path) => relative(root, path));
  if (rels.length === 0 || git(root, ["rev-parse", "--git-dir"]) === null) return out;
  const designers = new Set((config.designers ?? []).map((email) => email.toLowerCase()));
  const log = git(root, ["log", "--format=%ae|%h|%s", "--", ...rels]) ?? "";
  const foreign = log
    .split("\n")
    .filter(Boolean)
    .map((entry) => entry.split("|"))
    .filter(([email]) => !designers.has(email.toLowerCase()));
  if (foreign.length > 0) {
    for (const [email, hash, subject] of foreign) {
      out.push({ id: `designer-owned:${label}`, status: "fail", message: `changed in commit ${hash} ("${subject}") by ${email}, who is not listed as a designer` });
    }
  }
  const dirty = (git(root, ["status", "--porcelain", "--", ...rels]) ?? "").split("\n").filter(Boolean);
  if (dirty.length > 0 && role !== "designer") {
    out.push({ id: `designer-owned:${label}`, status: "fail", message: `uncommitted changes to designer-owned files: ${dirty.map((entry) => entry.slice(3)).join(", ")}` });
  }
  if (out.length === 0) out.push({ id: `designer-owned:${label}`, status: "pass", message: "changed only by a designer" });
  return out;
}

function checkThemeLock() {
  const checks = [];
  const lockFile = join(root, ".ards", "theme.lock.json");
  if (!existsSync(lockFile)) {
    checks.push({ id: "theme-lock", status: "fail", message: "no .ards/theme.lock.json — run /ards-init" });
    return checks;
  }
  const lock = readJson(lockFile).files ?? {};
  const current = themeFiles(root, config);
  let clean = true;
  for (const rel of current) {
    if (!(rel in lock)) {
      clean = false;
      checks.push({ id: "theme-lock", status: "fail", message: "a theme file was added outside /ards-design", file: rel });
    } else if (lock[rel] !== sha256(join(root, rel))) {
      clean = false;
      checks.push({ id: "theme-lock", status: "fail", message: "theme file changed outside /ards-design (only a designer may change the theme)", file: rel });
    }
  }
  for (const rel of Object.keys(lock)) {
    if (!current.includes(rel)) {
      clean = false;
      checks.push({ id: "theme-lock", status: "fail", message: "a locked theme file was removed", file: rel });
    }
  }
  if (clean) checks.push({ id: "theme-lock", status: "pass", message: `${current.length} theme file(s) match the lock` });
  checks.push(...authorship([lockFile], "theme-lock"));
  return checks;
}

// ---------- Run ----------

const files = selectContracts(root, ids);
const results = [];
let allOk = true;

for (const file of files) {
  const { contract, checks } = checkContract(file);
  allOk = report(`${contract.id} — ${contract.title}`, checks, asJson) && allOk;
  results.push({ id: contract.id, checks });
}
const themeChecks = checkThemeLock();
allOk = report("Theme (designer only)", themeChecks, asJson) && allOk;
results.push({ id: "theme", checks: themeChecks });

if (asJson) console.log(JSON.stringify({ ok: allOk, phase, results }, null, 2));
else console.log(allOk ? "\nStatic check: PASS" : "\nStatic check: FAIL");
process.exit(allOk ? 0 : 1);
