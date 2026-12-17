---
name: ards-code-review
description: ARDS Code Review for developers — after business logic has been wired to a design pull request, walk every scenario of every contract in the pull request description on the wired screen, end to end, with a verdict per contract, check that nothing broke outside those flows (screens that use a changed shared component, older contracts), and run the project-wide checks (contract layout, what was replaced is really there, no sample data left, no new dependencies, no ARDS files in the repository, contracts edited only by the designer). Use for "/ards-code-review", "ARDS code review", "check it against the contract", "can this design PR be merged".
---

# ARDS Code Review

The designer's pull request carries one or more design changes, one commit each, and their contracts in its **description**, in `ards:contract` blocks — one per flow. Each contract says what was replaced, which places outside the flow it touches, and describes the whole flow as numbered scenarios. The developer has wired the logic. This review answers, for each contract: is the replacement in place, does the whole flow work as the contract says — and did anything else in the app break?

There are no scripts and no setup step: you do every check yourself and write the report. Read [../ards-design/references/setup.md](../ards-design/references/setup.md) and [open-project.md](../ards-design/references/open-project.md) first. The developer may give just a pull request link (`/ards-code-review https://github.com/<owner>/<repo>/pull/<n>`): download the project or reuse the copy already there, check out the pull request's branch (`gh pr checkout <n>`), install what it needs and start the app. The review does not depend on how the project is built. Run from the project root. Speak the user's language.

## Steps

1. **Pick the contracts.** Find the pull request (the link given, or the one of this branch: `gh pr view --json number,author,body,baseRefName`) and take every `ards:contract` block from its description. The user may name ids, or a pull request number. Without `gh`, ask the user to paste the description; without contracts there is nothing to review.
2. **Run the checks** and start `.git/ards/reports/review.md` with a table of them (PASS / FAIL / WARN, with `file:line` for each failure):
   - **Contract layout**, per contract: [contract.md](../ards-design/references/contract.md), "Check the layout".
   - **Sample data:** no source file still imports or reads a sample file (`*.sample.*`). Search the source for `.sample`; each hit is a FAIL in that file. Sample files themselves should be deleted once nothing uses them (WARN if they remain).
   - **Dependencies:** `git diff --name-only <base>...HEAD` lists no dependency manifest or lock file changed by a *design* commit (a message ending `(contract <id>)`). A FAIL: a design change must not add libraries. Dependencies the developer added while wiring are theirs; mention them.
   - **No ARDS files in the repository:** `git diff --name-only --diff-filter=d <base>...HEAD` lists nothing under `.ards/`, no contract, video or report (deleting old ARDS files is fine). A FAIL otherwise.
   - **Contracts edited only by the designer:** the description's edit history — `gh api graphql -f query='query($o:String!,$r:String!,$n:Int!){repository(owner:$o,name:$r){pullRequest(number:$n){author{login} userContentEdits(first:100){nodes{editor{login} diff}}}}}'` with the owner, repository and number. An edit by anyone other than the author that changes text inside an `ards:contract` block is a FAIL. Never edit the description's contracts yourself.
   - **Files outside every contract:** design commits (`(contract <id>)` in the message) that change files no contract lists in `## Scope` — WARN, name them.
3. **Check what was replaced.** For each row of each contract's `## Replaced`, look at the screen and the code: the "Now" is there and the "Before" is gone. Record each row as PASS or FAIL in the report.
4. **Walk the scenarios, in order, as one flow.** Start the wired app (`ards.devCommand`, in the background, open-project.md section 8) and open `ards.devUrl` with the browser tool this session has — the real app, not a mock-up. Follow the cycle the contract describes across components: the button opens the drawer, the choice in the drawer changes the filter, the list changes. Control slow and failed responses the way the Verification section says — at the HTTP boundary when the browser tool can intercept requests, otherwise by making the adapter reject for one run and restoring it — and check after a success that the data was really saved when the contract asks for it. In the report, list every scenario of every contract, contract by contract, with PASS, FAIL or SKIPPED and what you saw. Never mark PASS what you could not run: SKIPPED, and why. Without a browser tool every scenario is SKIPPED and the verdict cannot be PASS; say so.
5. **Check outside the flows** ([impact.md](../ards-design/references/impact.md), sections 2–4), on the wired app: before-and-after screenshots of every screen in each contract's `## Affected` (base = the pull request's base branch); and, since the developer may have changed shared files too, rebuild the impact map from the whole diff and add any screen it finds. Walk the scenarios of older contracts from the contract library that use a changed file. Run the project's own checks. Each regression is a FAIL in the report: the screen or old contract, what broke, and the change it comes from.
6. **Explain each FAIL** in one sentence: what the contract says, what the screen does, and where in the code (`file:line`) it comes from.
7. **Fix only what is the developer's.** Offer to fix code that breaks the flow, a regression or a check (a missing handler, a sample file still imported). Never edit the contract to make the review pass — if the contract is wrong or the design should change, that goes back to the designer (`/ards-design`). Say so plainly.
8. **Re-run** the checks, the scenarios and the checks outside the flows after fixes until the result is stable.
9. **Verdict, per contract and overall.** A contract PASSes only when its layout passes, the checks pass in its Scope files, every `## Replaced` row holds, every one of its scenarios passed and every screen in its `## Affected` holds. The pull request PASSes only when every contract does, no check failed in a file no contract lists, and no regression was found outside the flows. It is a recommendation; a person decides on the merge. Posting the report as a pull request comment needs the user's yes each time.
10. **One contract fails, the rest pass:** say so plainly and tell the user the designer can move that change to its own pull request so the rest can merge (`/ards-pr`, "Move one change out"). That decision and the move are the designer's — a developer does not split a design pull request.

## Notes

- `<base>` is the pull request's base branch.
- A WARN is not a failure; mention it.
- If the app does not start or another app answers at `ards.devUrl`, fix that rather than skipping the scenarios.
- Do not remove scenarios or loosen the expected observations to get a pass.
- The report stays in `.git/ards/reports/`; it is never committed.
