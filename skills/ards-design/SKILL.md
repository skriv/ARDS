---
name: ards-design
description: Designer / PM workflow of ARDS — change UI in the project with HeroUI v3 components (replace a hand-written element, add a component or a screen, restyle, change the theme) and write the design contract, state preview and baseline screenshots that the developer's work is later reviewed against. Use for requests like "replace this button with a HeroUI component", "замени кнопку на компонент из HeroUI", "сделай новый экран", "поменяй акцентный цвет", "/ards-design".
---

# Design a change and write its contract

You are working for a designer or PM. They describe a visual change in plain words; you make it in code, and you leave behind a contract that tells the developer exactly what was changed, what is locked, and what they must wire. Speak to the user in their language, without code jargon.

`<ARDS>` is the plugin root: two levels above this file. Run scripts from the project root. If `.ards/config.json` is missing, run `/ards-init` first. If `.ards/local.json` says `developer`, stop: design changes and theme changes are made by a designer.

Read [references/contract.md](references/contract.md) before writing a contract.

## Rules of the role

- Change presentation only: markup, HeroUI components, classes, theme. Do not write or rewire business logic, API calls, stores or routing. Existing handlers stay in the screen file untouched; list what must be connected as developer slots.
- Use HeroUI v3 as documented for the **installed** version: read `node_modules/@heroui/react/docs/llms.txt`, then the component page under `docs/components/`. Use the `heroui-react` MCP tools or skill for source and styles. Never rely on HeroUI v2 knowledge.
- Follow `DESIGN.md`. Use semantic tokens and HeroUI props; no inline styles, hex colours, arbitrary Tailwind values or `!important` on a HeroUI component.
- One contract per element or component. The contract id is kebab-case and is also the `data-ards-id` on the element.

## Steps for a UI change

1. **Find the element** the user means. If two candidates fit, show both and ask. Work on a new branch `design/<id>` (ask before creating it).
2. **Choose the component and its props** from the docs. Say in one sentence what you chose and why.
3. **Make the change.**
   - If the element has states driven by data (pending, disabled, error, empty, selected), put it in a small presentational component in `src/components/` whose props are those states plus the handlers. The screen keeps its logic and renders the new component.
   - Put `data-ards-id="<id>"` on the HeroUI element.
   - Leave developer slots unwired in the screen (`<SaveButton />`), unless the user asks you to keep the existing wiring.
4. **Write the preview** `.ards/previews/<id>.preview.tsx`: import the real component and export `states`, one entry per props state.
5. **Write the contract** `.ards/contracts/<id>.contract.json` (see the reference). Take `createdBy` from `git config user.name` / `user.email`, `baseCommit` from `git rev-parse --short HEAD`, `herouiVersion` from `node_modules/@heroui/react/package.json`.
6. **Check it.**
   - `node <ARDS>/scripts/validate-contract.mjs <id>`
   - `node <ARDS>/scripts/static-check.mjs <id> --phase design` — developer slots show as SKIP; anything FAIL is yours to fix.
   - The project's build.
7. **Save baselines:** `node <ARDS>/scripts/render-states.mjs <id> --update`. It renders every state at every viewport and saves `.ards/baselines/<id>/<state>@<viewport>.png`.
8. **Show the designer.** Open a few baseline images (default, one interaction state, each data state) and the page `<devUrl>/ards.html?contract=<id>`. Report any accessibility finding the run printed (for example a contrast failure) and let the designer decide. Change and repeat from step 3 until they approve.
9. **Commit and open the pull request** — only when the user says so. The description comes from the contract:
   - What changed (summary, before → after, baseline images).
   - What is locked.
   - What the developer must wire: each `ownership.open` slot with its description.
   - "Run `/ards-code-review` after wiring."

## Theme changes (designer only)

The theme is every file matched by `themePaths` in `.ards/config.json`. Only this skill may change it.

1. Make the smallest change that does the job, in this order: theme token (`--accent`, `--radius`) → one component's variable → the component's BEM class in `@layer components` → a new modifier class → a new named theme in `src/themes/<name>/`. Read token and class names from the installed version (`heroui-theming` skill or the `get_theme_variables` MCP tool); define light and dark; keep focus rings and reduced-motion behaviour.
2. Update `DESIGN.md` so it matches the CSS. The CSS is the source of truth.
3. Write a contract with `"kind": "theme"` listing each change (`level`, `name`, `mode`, `from`, `to`) and `affectedContracts`.
4. Refresh the baselines of every contract: `node <ARDS>/scripts/render-states.mjs --update`, and show the designer what changed.
5. `node <ARDS>/scripts/theme-lock.mjs --update`.
6. Validate, then commit on the user's word.

## When something does not fit

- The request needs logic (a new API call, new data): make the visual part, describe the missing logic as a developer slot, and say so.
- HeroUI has no fitting component: say so and propose the closest composition; do not hand-roll a look-alike.
- The stack blocks it (React < 19, Tailwind < 4): stop and explain.
