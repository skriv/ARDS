// Shared helpers for the ARDS scripts. No dependencies beyond Node 22.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const PLUGIN_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

/** Walk up from `start` to the folder that holds `.ards/config.json`. */
export function findProjectRoot(start = process.cwd()) {
  let dir = resolve(start);
  for (;;) {
    if (existsSync(join(dir, ".ards", "config.json"))) return dir;
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

export function requireProjectRoot(start) {
  const root = findProjectRoot(start);
  if (!root) {
    console.error("ARDS is not connected to this project (no .ards/config.json). Run /ards-init first.");
    process.exit(2);
  }
  return root;
}

export const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));

export function loadConfig(root) {
  return readJson(join(root, ".ards", "config.json"));
}

/** The local, uncommitted role file: { "role": "designer" | "developer" }. */
export function loadRole(root) {
  const file = join(root, ".ards", "local.json");
  if (!existsSync(file)) return "developer";
  try {
    return readJson(file).role === "designer" ? "designer" : "developer";
  } catch {
    return "developer";
  }
}

export function listContracts(root) {
  const dir = join(root, ".ards", "contracts");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith(".contract.json"))
    .sort()
    .map((name) => join(dir, name));
}

/** Contracts to work on: the ids given on the command line, or all of them. */
export function selectContracts(root, ids) {
  const all = listContracts(root);
  if (ids.length === 0) return all;
  return ids.map((id) => {
    const file = join(root, ".ards", "contracts", `${id}.contract.json`);
    if (!existsSync(file)) {
      console.error(`No contract with id "${id}" in .ards/contracts/`);
      process.exit(2);
    }
    return file;
  });
}

export const sha256 = (file) => createHash("sha256").update(readFileSync(file)).digest("hex");

export function git(root, args) {
  try {
    return execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null;
  }
}

function globToRegExp(glob) {
  let out = "";
  for (let i = 0; i < glob.length; i++) {
    const ch = glob[i];
    if (ch === "*") {
      if (glob[i + 1] === "*") {
        out += ".*";
        i++;
        if (glob[i + 1] === "/") i++;
      } else {
        out += "[^/]*";
      }
    } else {
      out += /[.+^${}()|[\]\\?]/.test(ch) ? `\\${ch}` : ch;
    }
  }
  return new RegExp(`^${out}$`);
}

export function matchesAny(relPath, globs) {
  const normal = relPath.split(sep).join("/");
  return globs.some((glob) => globToRegExp(glob).test(normal));
}

const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "build", ".next", ".heroui-docs", ".ards"]);

/** Every project file (relative path) for which `keep` returns true. */
export function walkFiles(root, keep) {
  const found = [];
  const visit = (dir) => {
    for (const name of readdirSync(dir)) {
      if (SKIP_DIRS.has(name)) continue;
      const full = join(dir, name);
      const rel = relative(root, full).split(sep).join("/");
      if (statSync(full).isDirectory()) visit(full);
      else if (keep(rel)) found.push(rel);
    }
  };
  visit(root);
  return found.sort();
}

export function themeFiles(root, config) {
  return walkFiles(root, (rel) => matchesAny(rel, config.themePaths ?? []));
}

/** Minimal JSON Schema check: the subset used by schema/contract.schema.json. */
export function validateSchema(value, schema, path = "$") {
  const errors = [];
  const typeOf = (v) => (Array.isArray(v) ? "array" : v === null ? "null" : Number.isInteger(v) ? "integer" : typeof v);
  if ("const" in schema && value !== schema.const) errors.push(`${path}: must be ${JSON.stringify(schema.const)}`);
  if (schema.enum && !schema.enum.includes(value)) errors.push(`${path}: must be one of ${schema.enum.join(", ")}`);
  if (schema.type) {
    const actual = typeOf(value);
    const ok = actual === schema.type || (schema.type === "number" && actual === "integer");
    if (!ok) {
      errors.push(`${path}: expected ${schema.type}, got ${actual}`);
      return errors;
    }
  }
  if (typeof value === "string") {
    if (schema.minLength && value.length < schema.minLength) errors.push(`${path}: shorter than ${schema.minLength} characters`);
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) errors.push(`${path}: does not match ${schema.pattern}`);
  }
  if (Array.isArray(value)) {
    if (schema.minItems && value.length < schema.minItems) errors.push(`${path}: needs at least ${schema.minItems} item(s)`);
    if (schema.items) value.forEach((item, i) => errors.push(...validateSchema(item, schema.items, `${path}[${i}]`)));
  }
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const key of schema.required ?? []) if (!(key in value)) errors.push(`${path}: missing "${key}"`);
    for (const [key, child] of Object.entries(value)) {
      if (schema.properties?.[key]) errors.push(...validateSchema(child, schema.properties[key], `${path}.${key}`));
      else if (schema.additionalProperties === false) errors.push(`${path}: unknown field "${key}"`);
    }
  }
  return errors;
}

/** Print check results and return true when none failed. */
export function report(title, checks, asJson) {
  const failed = checks.filter((check) => check.status === "fail");
  if (!asJson) {
    console.log(`\n${title}`);
    const mark = { pass: "PASS", fail: "FAIL", warn: "WARN", skip: "SKIP" };
    for (const check of checks) {
      const where = check.file ? ` (${check.file}${check.line ? `:${check.line}` : ""})` : "";
      console.log(`  ${mark[check.status]}  ${check.id} — ${check.message}${where}`);
    }
  }
  return failed.length === 0;
}
