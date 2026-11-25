---
name: ards-init
description: Connect ARDS (Agentic Ready Design System) to the React project in the current folder — check that the stack can take HeroUI v3, install HeroUI, set up the .ards folder, the state preview page and the theme lock. Use when the user says "connect ARDS", "подключи ARDS", "/ards-init", or starts design work in a project that has no .ards/config.json.
---

# Connect ARDS to a project

ARDS lets a designer or PM change UI in an existing React project with HeroUI v3 components. Every change gets a contract in `.ards/contracts/`, and the developer's later work is reviewed against it. This skill prepares a project for that.

`<ARDS>` below is the plugin root: the folder two levels above this file (the skill's base directory is shown when the skill loads). Run every script from the project root. Speak to the user in their language and in plain words; they may not be a developer.

## Steps

1. **Diagnose.** Run `node <ARDS>/scripts/init-project.mjs`. It changes nothing.
   - If it prints "Cannot connect yet", stop and explain each blocker in plain words. HeroUI v3 needs React 19+ and Tailwind CSS v4; upgrading the project is the developers' decision, not something to do here.
2. **Ask the role** if the user has not said it: designer / PM, or developer. The role is stored only on this machine.
3. **Install what is missing**, one item at a time, telling the user what each command does first:
   - HeroUI: `<package manager> add @heroui/react @heroui/styles`.
   - In the main CSS, put `@import "@heroui/styles";` on the line after `@import "tailwindcss";`.
   - Browser tool: `npm install -g agent-browser`. It uses the Chrome already on the machine; `agent-browser install` is only needed when `agent-browser doctor --offline --quick` finds no Chrome.
   - `ffmpeg` is needed only for `/ards-record`.
4. **Give agents the HeroUI context.** The component docs already ship in `node_modules/@heroui/react/docs/` and match the installed version; always read from there first. Then:
   - Save the default design guide: `curl -fsSL https://heroui.com/react/DESIGN.md -o DESIGN.md` (skip if a `DESIGN.md` exists).
   - Add this line to `AGENTS.md` or `CLAUDE.md` (create `CLAUDE.md` if neither exists): `Build UI with HeroUI v3. Before using a component read node_modules/@heroui/react/docs/llms.txt and the page it links. Follow [DESIGN.md](./DESIGN.md) for all visual and interaction decisions.`
   - Offer, and run only on a clear yes because they download and run an install script from heroui.com: the HeroUI skills `heroui-react` and `heroui-theming` — `curl -fsSL https://heroui.com/install | HEROUI_SKILL_SCOPE=project bash -s heroui-react` (and `heroui-theming`).
5. **Create `.ards/`.** Run `node <ARDS>/scripts/init-project.mjs --write --role designer` (or `--role developer`). It creates `.ards/config.json`, `.ards/local.json` (the role, not committed), the preview page `ards.html` with `.ards/preview-main.tsx`, the theme lock, and the ignore lines.
   - Add `".ards"` to `include` in `tsconfig.json` so previews are type-checked.
   - Check the port: the dev server must really be this project. Open `<devUrl>/ards.html`; if another app answers on that port, pick a free port, set it in the project's dev script and in `devUrl` of `.ards/config.json`.
6. **Designers list.** `designers` in `.ards/config.json` holds the git emails allowed to change contracts, baselines and the theme. A designer's own email is added by the script; a developer must not add themselves.
7. **Offer CODEOWNERS** (apply only on a yes): the paths in `themePaths` and `.ards/` owned by the designers.
8. **Verify and commit.** Run the project's build. Then commit the setup as its own commit ("Connect ARDS and HeroUI v3") — ask before committing.

## Tell the user at the end

What was installed, the role on this machine, the preview address (`<devUrl>/ards.html`), and the next step: `/ards-design` for a designer, `/ards-code-review` for a developer.
