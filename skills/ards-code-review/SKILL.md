---
name: ards-code-review
description: ARDS Code Review for developers — after business logic has been wired to a design change, check the code against the designer's contract: locked props, developer slots, HeroUI invariants, the theme lock, and every state at every viewport rendered in a real browser and compared with the designer's baselines. Use for "/ards-code-review", "ARDS code review", "проверь по контракту", "можно ли мержить дизайн-PR".
---

# ARDS Code Review

The designer's pull request carries contracts in `.ards/contracts/`. The developer has wired the logic. This review answers one question: does every contract still hold?

`<ARDS>` is the plugin root: two levels above this file. Run from the project root. Speak the user's language.

## Steps

1. **Run the review:** `node <ARDS>/scripts/review.mjs` (add contract ids to limit it; `--static-only` skips the browser). It runs three stages and writes `.ards/reports/review.md`:
   - Contract: schema, baselines present for every state and viewport.
   - Code against contract: the element with `data-ards-id` exists, is the contracted HeroUI component, locked props unchanged, invariants hold, every required developer slot is wired with something real, the preview renders the real component, designer-owned files were changed only by designers, theme files match the theme lock.
   - States in the browser: each state at each viewport — expected attributes and text, screenshot against the baseline, accessible role and name, no new axe violations, and the element present on its real screen.
2. **Read the report and explain each FAIL** in one sentence: what the contract says, what the code does, where (`file:line`). For a visual failure, open the diff image named in the report and say what differs.
3. **Fix only what is the developer's.** Offer to fix code that broke a contract (a changed variant, a removed binding, an inline style). Never edit a contract, a preview, a baseline, a theme file or the theme lock to make the review pass — if the contract itself is wrong or the design should change, that goes back to the designer (`/ards-design`). Say so plainly.
4. **Re-run** after fixes until the result is stable.
5. **Verdict.** PASS means every contract holds; it is a recommendation, and a person decides on the merge. Posting the report as a pull request comment needs the user's yes each time.

## Notes

- A WARN on an optional slot is not a failure; mention it.
- If the render stage says another app is using the port, fix `devUrl` / the dev script port rather than skipping the stage.
- Do not lower `diffThreshold` or delete states to get a pass.
