---
name: ards-update
description: Bring the shadcn/ui components of a project connected to ARDS up to date with the registry — see which components differ, show each diff, overwrite only the approved ones (and update the shadcn CLI), refresh the skill and rules, then re-check the contracts the update touches. Use for "/ards-update", "check for shadcn updates", "update the shadcn components", "is there a shadcn update", or when the session start note says components differ from the registry.
---

# Update shadcn/ui components

shadcn/ui components are source code in the project (`src/components/ui/`), so there is no single version to bump: each component can differ from the registry, because shadcn improved it or because someone edited it here. Every component is part of every screen that uses it, so an update is a design event. ARDS shows the differences first and changes nothing without a yes.

`<ARDS>` is the plugin root: two levels above this file. Run from the project root. Speak the user's language, in plain words.

## Steps

1. **Check.** `node <ARDS>/scripts/shadcn-update.mjs check --diff`. It runs `shadcn add <every installed component> --diff` as a dry run and lists the components that differ from the registry, with their diffs, and whether a newer shadcn CLI is out (it also ships the base stylesheet `shadcn/tailwind.css`). If nothing differs and the CLI is current, say so and stop.
2. **Explain each difference** in a sentence: what the registry version changes (a new variant, a fixed focus ring, a renamed prop). A difference that removes something this project added on purpose is a local edit: look it up with `git log -p -- src/components/ui/<name>.tsx` and say so — overwriting it would undo a design decision.
3. **Confirm.** Ask which components to update; recommend leaving local edits alone. Work on a branch `design/shadcn-update-<date>` (ask before creating it).
4. **Apply.** `node <ARDS>/scripts/shadcn-update.mjs apply <component …>` (add `--cli` to update the shadcn package too, `--all` only when the user asked for everything). In one run it overwrites those components from the registry, refreshes the shadcn skill and the rules block, and writes `.ards/reports/shadcn-update.md`:
   - the components that changed, the files that use them, and the contracts to re-check (those whose `## Scope` files render them);
   - every contract, when `shadcn/tailwind.css` changed, because base styles can move any component.
5. **Build**, and fix what the update broke in code (a renamed prop, a removed part). Changes to components under contract follow `/ards-design`; never loosen a contract to make the build pass.
6. **Walk the affected contracts.** For each contract to re-check, walk its scenarios on the running app as `/ards-code-review` does (step 2). For each scenario that no longer holds, say what changed and either adjust through `/ards-design` or restore the old component with `git checkout -- src/components/ui/<name>.tsx`.
7. **Review and commit.** `node <ARDS>/scripts/review.mjs --all` must pass. Commit on the user's word; the pull request description is the summary of the update report.

## Notes

- The session start hook checks once a day and only reports. Nothing is ever updated without this skill being run.
- The theme is not touched by an update: `shadcn add --overwrite` replaces component files only. A theme change goes through `/ards-design`.
- If the check cannot reach the registry, say so and try again later.
