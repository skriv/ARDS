---
name: ards-code-review
description: ARDS Code Review for developers — after business logic has been wired to a design pull request, walk every scenario of the pull request's contract on the wired screen, end to end, and run the project-wide checks (shadcn/ui only, theme, no sample data left, contracts changed only by designers). Use for "/ards-code-review", "ARDS code review", "check it against the contract", "can this design PR be merged".
---

# ARDS Code Review

The designer's pull request carries one contract, `.ards/contracts/<id>.md`: the whole flow the change builds, as numbered scenarios. The developer has wired the logic. This review answers one question: does the whole flow work as the contract says?

`<ARDS>` is the plugin root: two levels above this file. Run from the project root. Speak the user's language.

## Steps

1. **Run the script checks:** `node <ARDS>/scripts/review.mjs`. By default it takes the contracts this branch adds or changes (compared with `baseBranch` in `.ards/config.json`); pass ids to choose, or `--all` for every contract. It writes `.ards/reports/review.md` with:
   - Contract: the layout of each contract (title and version, Scope, Integration, scenario table, unique IDs, files in Scope exist).
   - Project checks: every source file uses only the shadcn/ui components in `src/components/ui/` (no hand-written controls, no handlers on plain tags, no raw colours or inline styles, no other UI library); no CSS outside the theme restyles a component, and an edited shadcn component is listed in a contract's Scope (WARN otherwise); the standard theme tokens in the main CSS are unchanged; the theme is connected as configured; no source file still imports a `<Name>.sample.ts`; contracts were changed only by designers.
   - Scenarios — TO CHECK: every scenario of the contract, in order.
2. **Walk the scenarios, in order, as one flow.** Open the wired app at `<devUrl>` with `agent-browser` (`open`, `snapshot -i` for refs, `click`, `fill`, `press`, `get text`, `eval` for focus, attributes and request counts), not a preview. Follow the cycle the contract describes across components: the button opens the drawer, the choice in the drawer changes the filter, the list changes. Control slow and failed responses the way the Verification section says — at the HTTP boundary when there is one (`agent-browser network route`), otherwise by making the adapter reject for one run and restoring it — and check after a success that the data was really saved when the contract asks for it. In `.ards/reports/review.md`, replace each TO CHECK with PASS, FAIL or SKIPPED and write in "Seen" what you observed. Never mark PASS what you could not run: SKIPPED, and why.
3. **Explain each FAIL** in one sentence: what the contract says, what the screen does, and where in the code (`file:line`) it comes from.
4. **Fix only what is the developer's.** Offer to fix code that breaks the flow or a project rule (a missing handler, a sample file still imported, an inline style). Never edit the contract to make the review pass — if the contract is wrong or the design should change, that goes back to the designer (`/ards-design`). Say so plainly.
5. **Re-run** the script and the scenarios after fixes until the result is stable.
6. **Verdict.** PASS only when the script checks pass and every scenario passed. It is a recommendation; a person decides on the merge. Posting the report as a pull request comment needs the user's yes each time.

## Notes

- A WARN is not a failure; mention it.
- If the app does not start or another app answers on the port, fix `devUrl` or the dev script port rather than skipping the scenarios.
- Do not remove scenarios or loosen the expected observations to get a pass.
