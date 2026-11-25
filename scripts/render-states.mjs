#!/usr/bin/env node
// Renders every state of a contract in a real browser (agent-browser) at every viewport.
// Usage: node render-states.mjs [contract-id ...] [--update] [--json]
//   --update   designer only: save the screenshots as the new baselines
//   default    compare with the baselines and check attributes, text and accessibility
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { loadConfig, loadRole, readJson, report, requireProjectRoot, selectContracts } from "./lib/common.mjs";

const args = process.argv.slice(2);
const asJson = args.includes("--json");
const update = args.includes("--update");
const ids = args.filter((arg) => !arg.startsWith("--"));

const root = requireProjectRoot();
const config = loadConfig(root);
if (update && loadRole(root) !== "designer") {
  console.error("Only a designer may save baselines (role in .ards/local.json).");
  process.exit(2);
}

const previewUrl = `${config.devUrl}${config.previewPath}`;
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

// ---------- dev server ----------

async function isOurServer() {
  try {
    const response = await fetch(previewUrl, { signal: AbortSignal.timeout(3000) });
    return response.ok && (await response.text()).includes("ARDS state preview");
  } catch {
    return false;
  }
}

async function isPortBusy() {
  try {
    await fetch(config.devUrl, { signal: AbortSignal.timeout(3000) });
    return true;
  } catch {
    return false;
  }
}

let server = null;
async function ensureServer() {
  if (await isOurServer()) return;
  if (await isPortBusy()) {
    console.error(`${config.devUrl} is answering, but it is not this project's ARDS preview. Another app is using the port; change devUrl in .ards/config.json and the dev script's port.`);
    process.exit(2);
  }
  server = spawn(config.devCommand, { cwd: root, shell: true, stdio: "ignore", detached: true });
  for (let i = 0; i < 40; i++) {
    await sleep(500);
    if (await isOurServer()) return;
  }
  stopServer();
  console.error(`The dev server did not come up at ${previewUrl} (command: ${config.devCommand}).`);
  process.exit(2);
}
function stopServer() {
  if (!server) return;
  try {
    process.kill(-server.pid);
  } catch {}
  server = null;
}

// ---------- agent-browser ----------

const session = `ards-${process.pid}`;
function browser(commandArgs, { allowFail = false } = {}) {
  try {
    const out = execFileSync("agent-browser", ["--session", session, "--json", ...commandArgs], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 32 * 1024 * 1024,
    });
    const parsed = JSON.parse(out.trim().split("\n").pop());
    if (!parsed.success && !allowFail) throw new Error(parsed.error ?? "agent-browser failed");
    return parsed;
  } catch (error) {
    if (allowFail) return { success: false, error: error.message, data: null };
    throw new Error(`agent-browser ${commandArgs.join(" ")}: ${error.stdout?.trim() || error.message}`);
  }
}
const evaluate = (js) => browser(["eval", js]).data.result;

// ---------- one contract ----------

function readElement(selector) {
  const raw = evaluate(
    `(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return "null"; ` +
      `return JSON.stringify({ attributes: Object.fromEntries([...el.attributes].map(a => [a.name, a.value])), ` +
      `text: el.textContent.replace(/\\s+/g, " ").trim(), focused: document.activeElement === el }); })()`,
  );
  return JSON.parse(raw);
}

async function renderContract(file) {
  const contract = readJson(file);
  const checks = [];
  const add = (id, status, message, extra = {}) => checks.push({ id, status, message, ...extra });
  if (contract.kind === "theme") return { contract, checks };

  const selector = `[data-ards-id="${contract.target.anchor}"]`;
  const stage = "[data-ards-stage]";
  const baselineDir = join(root, ".ards", "baselines", contract.id);
  const tmpDir = join(root, ".ards", "tmp", contract.id);
  rmSync(tmpDir, { recursive: true, force: true });
  mkdirSync(tmpDir, { recursive: true });
  if (update) {
    rmSync(baselineDir, { recursive: true, force: true });
    mkdirSync(baselineDir, { recursive: true });
  }
  const threshold = config.diffThreshold ?? 0.002;
  const a11yFound = {};

  for (const viewport of contract.responsive.viewports) {
    browser(["set", "viewport", String(viewport.width), String(viewport.height)]);
    for (const state of contract.states) {
      const label = `${state.name}@${viewport.name}`;
      const base = state.via === "props" ? state.name : (state.from ?? "default");
      browser(["open", `${previewUrl}?contract=${contract.id}&state=${base}&still=1`]);
      const ready = browser(["wait", `${stage}, [data-ards-error]`], { allowFail: true });
      const found = ready.success ? readElement(selector) : null;
      if (!found) {
        add(`render:${label}`, "fail", `the preview did not render the element for state "${base}"`);
        continue;
      }
      browser(["mouse", "move", "0", "0"]);

      let release = false;
      if (state.via === "interaction") {
        if (state.interaction === "hover") browser(["hover", selector]);
        if (state.interaction === "focus-visible") browser(["press", "Tab"]);
        if (state.interaction === "pressed") {
          const box = browser(["get", "box", selector]).data;
          browser(["mouse", "move", String(box.x + box.width / 2), String(box.y + box.height / 2)]);
          browser(["mouse", "down", "left"]);
          release = true;
        }
        await sleep(120);
      }

      // Attributes and text promised by the contract.
      const now = readElement(selector);
      const problems = [];
      for (const [name, expected] of Object.entries(state.expect?.attributes ?? {})) {
        if (now.attributes[name] !== expected) problems.push(`${name} should be "${expected}", is ${name in now.attributes ? `"${now.attributes[name]}"` : "absent"}`);
      }
      if (state.expect?.text !== undefined && now.text !== state.expect.text) problems.push(`text should be "${state.expect.text}", is "${now.text}"`);
      if (state.interaction === "focus-visible" && !now.focused) problems.push("Tab did not move keyboard focus to the element");
      add(`state:${label}`, problems.length ? "fail" : "pass", problems.length ? problems.join("; ") : "attributes and text match the contract");

      // Screenshot: save as baseline, or compare with it.
      const baseline = join(baselineDir, `${label}.png`);
      if (update) {
        browser(["screenshot", stage, baseline]);
        add(`baseline:${label}`, "pass", `saved ${relative(root, baseline)}`);
      } else if (!existsSync(baseline)) {
        add(`visual:${label}`, "fail", `no baseline ${relative(root, baseline)}`);
      } else {
        const diffImage = join(tmpDir, `${label}.diff.png`);
        const diff = browser(["diff", "screenshot", "--baseline", baseline, "--selector", stage, "--output", diffImage], { allowFail: true });
        if (!diff.success) add(`visual:${label}`, "fail", `could not compare: ${diff.error}`);
        else if (diff.data.dimensionMismatch) add(`visual:${label}`, "fail", "the rendered size differs from the baseline", { diff: relative(root, diffImage) });
        else {
          const ratio = diff.data.differentPixels / diff.data.totalPixels;
          const percent = `${(ratio * 100).toFixed(2)}%`;
          if (ratio <= threshold) add(`visual:${label}`, "pass", `matches the baseline (${percent} of pixels differ)`);
          else add(`visual:${label}`, "fail", `${percent} of pixels differ from the baseline (allowed ${(threshold * 100).toFixed(2)}%)`, { diff: relative(root, diffImage) });
        }
      }
      if (release) browser(["mouse", "up", "left"]);

      // Accessibility: name and role once, axe rules for every props state.
      if (state.name === "default" && viewport === contract.responsive.viewports[0]) {
        const info = JSON.parse(
          evaluate(
            `(() => { const el = document.querySelector(${JSON.stringify(selector)}); ` +
              `return JSON.stringify({ role: el.getAttribute("role") || ({ BUTTON: "button", A: "link", INPUT: "textbox" })[el.tagName] || el.tagName.toLowerCase(), ` +
              `name: (el.getAttribute("aria-label") || el.textContent).replace(/\\s+/g, " ").trim() }); })()`,
          ),
        );
        const ok = info.role === contract.a11y.role && info.name === contract.a11y.name;
        add("a11y:role-and-name", ok ? "pass" : "fail", ok ? `${info.role} "${info.name}"` : `expected ${contract.a11y.role} "${contract.a11y.name}", found ${info.role} "${info.name}"`);
      }
      if (state.via === "props" && viewport === contract.responsive.viewports[0]) {
        const audit = browser(["a11y", "--selector", selector], { allowFail: true });
        if (audit.success) a11yFound[state.name] = audit.data.violations.map((violation) => ({ rule: violation.id, impact: violation.impact, help: violation.help }));
      }
    }
  }

  // Accessibility rules: the designer's run records what exists; later runs may not add to it.
  const a11yFile = join(baselineDir, "a11y.json");
  if (update) {
    writeFileSync(a11yFile, `${JSON.stringify(a11yFound, null, 2)}\n`);
    const known = [...new Set(Object.values(a11yFound).flat().map((item) => `${item.rule} (${item.impact})`))];
    add("a11y:axe", known.length ? "warn" : "pass", known.length ? `recorded at design time, for the designer to decide: ${known.join(", ")}` : "no axe violations");
  } else if (existsSync(a11yFile)) {
    const accepted = readJson(a11yFile);
    const fresh = [];
    for (const [name, list] of Object.entries(a11yFound)) {
      const known = new Set((accepted[name] ?? []).map((item) => item.rule));
      for (const item of list) if (!known.has(item.rule)) fresh.push(`${item.rule} in state "${name}" — ${item.help}`);
    }
    add("a11y:axe", fresh.length ? "fail" : "pass", fresh.length ? `new accessibility violations: ${fresh.join("; ")}` : "no accessibility violations beyond those recorded at design time");
  }

  // The element must also exist on the real screen.
  if (contract.target.route) {
    const desktop = contract.responsive.viewports.at(-1);
    browser(["set", "viewport", String(desktop.width), String(desktop.height)]);
    browser(["open", "about:blank"]);
    browser(["open", `${config.devUrl}/${contract.target.route}`]);
    const onScreen = browser(["wait", selector], { allowFail: true });
    add("screen", onScreen.success ? "pass" : "fail", onScreen.success ? `present on ${contract.target.route}` : `not found on the screen ${contract.target.route}`);
  }

  return { contract, checks };
}

// ---------- run ----------

const files = selectContracts(root, ids);
const results = [];
let allOk = true;
await ensureServer();
try {
  for (const file of files) {
    const { contract, checks } = await renderContract(file);
    if (checks.length === 0) continue;
    allOk = report(`${contract.id} — ${contract.title}`, checks, asJson) && allOk;
    results.push({ id: contract.id, checks });
  }
} catch (error) {
  console.error(`\nRender check stopped: ${error.message}`);
  allOk = false;
} finally {
  browser(["close"], { allowFail: true });
  stopServer();
}

if (asJson) console.log(JSON.stringify({ ok: allOk, mode: update ? "update" : "check", results }, null, 2));
else console.log(update ? "\nBaselines saved." : allOk ? "\nRender check: PASS" : "\nRender check: FAIL");
process.exit(allOk ? 0 : 1);
