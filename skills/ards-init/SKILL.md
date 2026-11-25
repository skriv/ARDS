---
name: ards-init
description: Connect ARDS (Agentic Ready Design System) to the React project in the current folder — check that the stack can take HeroUI v3, install HeroUI, and set up the .ards folder. Use when the user says "connect ARDS", "подключи ARDS", "/ards-init", or starts design work in a project that has no .ards/config.json.
---

# Connect ARDS to a project

ARDS lets a designer or PM change UI in an existing React project with HeroUI v3 components. Every change gets a contract in `.ards/contracts/`, and the developer's later work is reviewed against it. This skill prepares a project for that.

`<ARDS>` below is the plugin root: the folder two levels above this file (the skill's base directory is shown when the skill loads). Run every script from the project root. Speak to the user in their language and in plain words; they may not be a developer.

## Steps

1. **Diagnose.** Run `node <ARDS>/scripts/init-project.mjs`. It changes nothing.
   - If it prints "Cannot connect yet", stop and explain each blocker in plain words. HeroUI v3 needs React 19+ and Tailwind CSS v4; upgrading the project is the developers' decision, not something to do here.
2. **Ask the role** if the user has not said it: designer / PM, or developer. The role is stored only on this machine.
3. **Install the tools that are missing**, one at a time, telling the user what each command does first:
   - Browser tool: `npm install -g agent-browser`. It uses the Chrome already on the machine; `agent-browser install` is only needed when `agent-browser doctor --offline --quick` finds no Chrome.
   - `ffmpeg` is needed only for `/ards-record`.
   - In the main CSS, `@import "@heroui/styles";` goes on the line after `@import "tailwindcss";` (add it after step 5 has installed the package).
4. **Create `.ards/`.** Run `node <ARDS>/scripts/init-project.mjs --write --role designer` (or `--role developer`). It creates `.ards/config.json`, `.ards/local.json` (the role, not committed), `.ards/contracts/` and `.ards/recordings/`, and the ignore lines. `baseBranch` is the branch design pull requests go into; the review compares with it.
5. **Download HeroUI in full.** Run `node <ARDS>/scripts/heroui-kit.mjs sync --latest`. This is the core of the setup, and the only time `--latest` is used (later version changes go through `/ards-update`): it installs the newest `@heroui/react` and `@heroui/styles` and builds a complete local copy matched to that version, so everyone after this works with the framework and its theme locally:
   - `.ards/heroui/docs/` — every component and guide page; `.ards/heroui/components.json` — the index with docs, source, style file and BEM classes per component.
   - `.ards/heroui/source/` — component source and style source.
   - `.ards/heroui/themes/` and `tokens.json` — the standard theme, its tokens, and the Theme Builder presets.
   - `.claude/skills/heroui-react` and `heroui-theming` — HeroUI's own agent skills (commit them).
   - `DESIGN.md` (created if missing) and a managed rules block in `CLAUDE.md` / `AGENTS.md`.
   Nothing downloaded is executed: files are copied from the package and from the HeroUI repository at the tag of the installed version. `.ards/heroui/` is not committed; anyone can rebuild it with `heroui-kit.mjs sync`. If the script warns that the repository could not be reached, say so: the kit is then partial (docs, built styles and the standard theme only) and should be synced again later.
6. **Finish the project setup.**
   - **Theme: always start with the standard HeroUI theme.** The script writes `"theme": "heroui-default"`. Apply it as HeroUI documents: on `<html>` set `class="light" data-theme="light"`, on `<body>` set `class="bg-background text-foreground"`, and add no token or component overrides to the CSS. A custom theme is never part of this setup: it is connected separately, afterwards, with the theme steps of `/ards-design` — and only when the user names one explicitly. If the project already has its own colours on `body` or its own theme, do not remove them silently: show what would change and ask.
   - Check the port: the dev server must really be this project. Open `<devUrl>`; if another app answers on that port, pick a free port, set it in the project's dev script and in `devUrl` of `.ards/config.json`.
7. **Design system only.** ARDS enforces that every UI element comes from HeroUI. The script lists the files that still contain hand-written elements under `legacy` in `.ards/config.json`; they only warn until converted, every other file fails the review on any violation. Tell the user how many files are in the list and offer to convert them with `/ards-design`, screen by screen. Routing or icon packages the project legitimately renders (for example `react-router-dom`) go in `allowedImports`, after asking.
8. **Designers list.** `designers` in `.ards/config.json` holds the git emails allowed to change contracts. A designer's own email is added by the script; a developer must not add themselves.
9. **Offer CODEOWNERS** (apply only on a yes): `.ards/contracts/` owned by the designers.
10. **Verify and commit.** Run the project's build. Then commit the setup as its own commit ("Connect ARDS and HeroUI v3") — ask before committing.

## Tell the user at the end

The HeroUI version and what the local kit contains (from the script's summary), the role on this machine, the app address (`<devUrl>`), and the next step: `/ards-design` for a designer, `/ards-code-review` for a developer.
