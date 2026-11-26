---
name: ards-init
description: Connect ARDS (Agentic Ready Design System) to the React project in the current folder — check the stack, set up shadcn/ui (Radix) with its CLI, its agent skill and its MCP server, and create the .ards folder. Use when the user says "connect ARDS", "/ards-init", or starts design work in a project that has no .ards/config.json.
---

# Connect ARDS to a project

ARDS lets a designer or PM change UI in an existing React project with shadcn/ui components. Every change gets a contract in `.ards/contracts/`, and the developer's later work is reviewed against it. This skill prepares a project for that.

shadcn/ui is not a package of finished components: its CLI copies each component's source into the project (`src/components/ui/`), where it belongs to the project. ARDS sets it up on Radix primitives and connects the three things that make it agent-ready: the CLI (`shadcn add`, `info`, `docs`, `search`), the official `shadcn` skill, and the `shadcn` MCP server.

`<ARDS>` below is the plugin root: the folder two levels above this file (the skill's base directory is shown when the skill loads). Run every script from the project root. Speak to the user in their language and in plain words; they may not be a developer.

## Steps

1. **Diagnose.** Run `node <ARDS>/scripts/init-project.mjs`. It changes nothing.
   - If it prints "Cannot connect yet", stop and explain each blocker in plain words. ARDS works with React 19+ and Tailwind CSS v4; upgrading the project is the developers' decision, not something to do here.
2. **Ask the role** if the user has not said it: designer / PM, or developer. The role is stored only on this machine.
3. **Install the tools that are missing**, one at a time, telling the user what each command does first:
   - Browser tool: `npm install -g agent-browser`. It uses the Chrome already on the machine; `agent-browser install` is only needed when `agent-browser doctor --offline --quick` finds no Chrome.
   - `ffmpeg` is needed only for `/ards-record`.
4. **Create `.ards/`.** Run `node <ARDS>/scripts/init-project.mjs --write --role designer` (or `--role developer`). It creates `.ards/config.json`, `.ards/local.json` (the role, not committed), `.ards/contracts/` and `.ards/recordings/`, and the ignore lines. `baseBranch` is the branch design pull requests go into; the review compares with it.
5. **The `@/*` import alias** (shadcn's Vite guide), if the diagnosis says it is missing. Show the change before making it:
   - `tsconfig.json`, and `tsconfig.app.json` when the project has one: `"compilerOptions": { "paths": { "@/*": ["./src/*"] } }`. Add `"baseUrl": "."` only for TypeScript 5 and older; TypeScript 7 has removed it.
   - `vite.config.ts`: `import path from "node:path"` and `resolve: { alias: { "@": path.resolve(__dirname, "./src") } }`; install `@types/node` as a dev dependency.
   - For Next.js and other frameworks follow https://ui.shadcn.com/docs/installation for that framework.
6. **Set up shadcn/ui.** Run `node <ARDS>/scripts/shadcn-kit.mjs setup`. It is the core of the setup and does, in one run:
   - `shadcn init -b radix -p nova` when there is no `components.json`: `components.json`, the `cn` helper in `src/lib/utils.ts`, the theme tokens and `@import "shadcn/tailwind.css"` in the main CSS, and the dependencies. If the project's main CSS already has its own colours, tell the user first: init writes the standard tokens into it.
   - the official agent skill into `.claude/skills/shadcn/` (`skills add shadcn/ui`; commit it with `skills-lock.json`);
   - the MCP server in `.mcp.json` (`shadcn mcp init --client claude`);
   - `.ards/theme.base.json` — the standard theme tokens as init wrote them; checks compare the main CSS against it;
   - `DESIGN.md` (created if missing) and a managed rules block in `CLAUDE.md` / `AGENTS.md`.
   Pass `--preset <code>` only when the user brings a preset from https://ui.shadcn.com/create; the base stays Radix. `node <ARDS>/scripts/shadcn-kit.mjs status` shows the result.
6a. **Company design system (when the user names one).** For Newo: "Newo Product Design System", repository `alexkrivov-newo/product-design-system`, registry `@newo`. Ask first; it replaces the standard theme and makes the project take every component from that design system.
   - The user creates a read-only GitHub token for that repository and puts it in the environment as `NEWO_DS_TOKEN` (never in a file in the repo). You never see or type the token.
   - In `components.json` add the registry, pinned to the latest release:
     `"registries": { "@newo": { "url": "https://api.github.com/repos/alexkrivov-newo/product-design-system/contents/public/r/{name}.json", "params": { "ref": "<latest vX.Y.Z>" }, "headers": { "Authorization": "Bearer ${NEWO_DS_TOKEN}", "Accept": "application/vnd.github.raw+json" } } }`
   - In `.ards/config.json` add `"designSystem": { "name": "Newo Product Design System", "registry": "@newo", "repo": "alexkrivov-newo/product-design-system" }`.
   - Run `node <ARDS>/scripts/shadcn-update.mjs apply --ds latest`: it installs the theme, every component and `DESIGN.md` from the design system and records the theme baseline. The project must use the same shadcn style (`radix-vega`), icon library (`phosphor`) and Tailwind 4; if `components.json` differs, say so and stop.
7. **Finish the project setup.**
   - **Theme: always start with the standard shadcn theme** (`"theme": "shadcn-default"`), unless step 6a connected a design system — then its theme is the start. Light is the default; dark mode is the `dark` class on `<html>`, and the base layer of the main CSS already sets `bg-background text-foreground` on `body`. A custom theme is never part of this setup: it is connected separately, afterwards, with the theme steps of `/ards-design` — and only when the user names one explicitly.
   - Check the port: the dev server must really be this project. Open `<devUrl>`; if another app answers on that port, pick a free port, set it in the project's dev script and in `devUrl` of `.ards/config.json`.
   - Tell the user to restart Claude Code and check `/mcp` for `shadcn` (Connected). You cannot see that yourself.
8. **Design system only.** ARDS enforces that every control comes from the shadcn/ui components in `src/components/ui/`. The script lists files that still contain hand-written controls under `legacy` in `.ards/config.json`; they only warn until converted, every other file fails the review on any violation. Tell the user how many files are in the list and offer to convert them with `/ards-design`, screen by screen. Routing packages the project legitimately renders (for example `react-router-dom`) go in `allowedImports`, after asking; the icon library from `components.json` is allowed already.
9. **Designers list.** `designers` in `.ards/config.json` holds the git emails allowed to change contracts. A designer's own email is added by the script; a developer must not add themselves.
10. **Offer CODEOWNERS** (apply only on a yes): `.ards/contracts/` owned by the designers.
11. **Verify and commit.** Run the project's build and `node <ARDS>/scripts/static-check.mjs --phase design`. Then commit the setup as its own commit ("Connect ARDS and shadcn/ui") — ask before committing.

## Tell the user at the end

The shadcn style and base, the components already in `src/components/ui/` (from `shadcn-kit.mjs status`), that the skill and MCP server are in place, the role on this machine, the app address (`<devUrl>`), and the next step: `/ards-design` for a designer, `/ards-code-review` for a developer.
