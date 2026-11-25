#!/usr/bin/env node
// Checks contracts against the schema plus the rules a schema cannot express.
// Usage: node validate-contract.mjs [contract-id ...] [--require-baselines] [--json]
import { existsSync } from "node:fs";
import { basename, join } from "node:path";
import { PLUGIN_ROOT, readJson, report, requireProjectRoot, selectContracts, validateSchema } from "./lib/common.mjs";

const args = process.argv.slice(2);
const asJson = args.includes("--json");
const requireBaselines = args.includes("--require-baselines");
const ids = args.filter((arg) => !arg.startsWith("--"));

const root = requireProjectRoot();
const schema = readJson(join(PLUGIN_ROOT, "schema", "contract.schema.json"));
const files = selectContracts(root, ids);
if (files.length === 0) {
  console.error("No contracts found in .ards/contracts/");
  process.exit(2);
}

const UI_REQUIRED = ["target", "component", "states", "ownership", "a11y", "responsive", "invariants"];
const results = [];
let allOk = true;

for (const file of files) {
  const checks = [];
  const add = (id, ok, message) => checks.push({ id, status: ok ? "pass" : "fail", message });
  let contract;
  try {
    contract = readJson(file);
  } catch (error) {
    add("json", false, `not valid JSON: ${error.message}`);
    allOk = report(basename(file), checks, asJson) && allOk;
    results.push({ file, checks });
    continue;
  }

  const schemaErrors = validateSchema(contract, schema);
  add("schema", schemaErrors.length === 0, schemaErrors.length ? schemaErrors.join("; ") : "matches the contract schema");
  add("id-matches-file", basename(file) === `${contract.id}.contract.json`, `file name must be ${contract.id}.contract.json`);

  if (contract.kind === "theme") {
    add("theme-section", Boolean(contract.theme), "a theme contract needs the \"theme\" section");
    for (const themeFile of contract.theme?.files ?? []) {
      add("theme-file-exists", existsSync(join(root, themeFile)), `theme file ${themeFile}`);
    }
  } else {
    const missing = UI_REQUIRED.filter((key) => !(key in contract));
    add("ui-sections", missing.length === 0, missing.length ? `missing section(s): ${missing.join(", ")}` : "all UI sections present");

    if (missing.length === 0) {
      add("target-file-exists", existsSync(join(root, contract.target.file)), `target file ${contract.target.file}`);
      add("anchor-is-id", contract.target.anchor === contract.id, "target.anchor must equal the contract id");

      const names = contract.states.map((state) => state.name);
      add("state-names-unique", new Set(names).size === names.length, "state names must be unique");
      add("default-state", names.includes("default"), "a state named \"default\" is required");
      for (const state of contract.states) {
        if (state.via === "interaction") {
          add(`state-${state.name}`, Boolean(state.interaction), `interaction state "${state.name}" needs "interaction"`);
          const from = state.from ?? "default";
          add(`state-${state.name}-from`, names.includes(from), `"${state.name}" starts from state "${from}", which must exist`);
        } else {
          add(`state-${state.name}`, state.props !== undefined, `props state "${state.name}" needs "props" (use {} for none)`);
        }
      }

      const preview = join(root, ".ards", "previews", `${contract.id}.preview.tsx`);
      add("preview-exists", existsSync(preview), `.ards/previews/${contract.id}.preview.tsx`);

      if (requireBaselines) {
        const absent = [];
        for (const state of contract.states) {
          for (const viewport of contract.responsive.viewports) {
            const shot = join(".ards", "baselines", contract.id, `${state.name}@${viewport.name}.png`);
            if (!existsSync(join(root, shot))) absent.push(shot);
          }
        }
        add("baselines", absent.length === 0, absent.length ? `missing baseline(s): ${absent.join(", ")}` : "a baseline exists for every state and viewport");
      }
    }
  }

  allOk = report(`${contract.id} — ${contract.title}`, checks, asJson) && allOk;
  results.push({ file, id: contract.id, checks });
}

if (asJson) console.log(JSON.stringify({ ok: allOk, results }, null, 2));
else console.log(allOk ? "\nAll contracts are valid." : "\nSome contracts are invalid.");
process.exit(allOk ? 0 : 1);
