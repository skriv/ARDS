---
name: ards-update
description: Check for a new HeroUI release and bring a project connected to ARDS up to date — packages, the local HeroUI kit, HeroUI's skills and rules — then show which components and contracts the update touches and re-check them. Use for "/ards-update", "проверь обновления HeroUI", "обнови HeroUI", "is there a new HeroUI version", or when the session start note says an update is available.
---

# Update HeroUI

HeroUI is the design system every screen is built from, so an update is a design event: a component may look or behave differently. ARDS updates everything local in one step and then makes the differences visible before anything is re-approved.

`<ARDS>` is the plugin root: two levels above this file. Run from the project root. Speak the user's language, in plain words.

## Steps

1. **Check.** `node <ARDS>/scripts/heroui-update.mjs check`. It compares the installed version with the newest release on npm and says whether the local kit matches. If nothing is newer and the kit is current, say so and stop. If only the kit is out of date, run `node <ARDS>/scripts/heroui-kit.mjs sync` and stop.
2. **Confirm.** Tell the user the two versions and that the update can change how components look. Work on a branch `design/heroui-<version>` (ask before creating it).
3. **Apply.** `node <ARDS>/scripts/heroui-update.mjs apply`. In one run it installs the new `@heroui/react` and `@heroui/styles`, rebuilds `.ards/heroui/` (docs, component and style source, themes, tokens, component index), refreshes HeroUI's skills in `.claude/skills/` and the rules block in `CLAUDE.md` / `AGENTS.md`, and writes `.ards/reports/heroui-update.md`. To move to a specific release instead of the newest: `apply --version <x.y.z>`.
4. **Read the report to the user**, shortest first:
   - how many components changed in source or styles, and which of those this project uses;
   - theme tokens that changed, with old and new values;
   - the contracts to re-check — those whose `## Scope` files use a changed component; all of them when base styles or the theme changed;
   - anything new or removed. For a component the project uses, open its page in `.ards/heroui/docs/components/` and its diff-relevant source, and say in a sentence what is different.
5. **Build**, and fix what the update broke in code (a renamed prop, a removed part). Changes to components under contract follow `/ards-design`; never loosen a contract to make the build pass.
6. **Walk the affected contracts.** For each contract to re-check, walk its scenarios on the running app as `/ards-code-review` does (step 2). For each scenario that no longer holds, say what changed and either adjust the component through `/ards-design` or stop and stay on the old version (`apply --version <old>` restores it).
7. **DESIGN.md.** If the report lists `DESIGN.md` under changes, show the difference between `.ards/heroui/DESIGN.md` and the project's `DESIGN.md`. On the standard theme, replace the project's file with the new one; with a custom theme, merge by hand.
8. **Review and commit.** `node <ARDS>/scripts/review.mjs --all` must pass. Commit on the user's word; the pull request description is the summary of the update report.

## Notes

- The session start hook checks once a day and only reports. Nothing is ever updated without this skill being run.
- If the script warns that the HeroUI repository could not be reached, the kit is partial: say so and sync again later.
- Older releases may not ship docs inside the package or may lack a skill; the script says which parts are missing.
