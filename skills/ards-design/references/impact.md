# Impact: did the change break something elsewhere?

A designer asks to change the log-out button. The easy way is to edit the project's shared `Button` — and every other button in the app changes with it. Each flow's own scenarios will still pass; the damage is on screens nobody looked at. This page is how ARDS catches it. `/ards-design`, `/ards-pr` and `/ards-code-review` all use it.

## 1. Before changing anything: the impact map

For every file you are about to change:

1. **Find who uses it.** Search the source for imports of the file (by path and by the names it exports). For a theme, token or global style, search for every place that uses the value or class. Repeat one level up for files that only re-export it (an `index` file).
2. **Sort the users.** Inside the flow (files in the contract's `## Scope`) or outside it. For each user outside, note the screen a person sees it on.
3. **A shared file** is one with users outside the flow. Tell the designer in plain words and ask:
   > "`Button` is used in 23 places on 9 screens. Change it only here, or everywhere?"
   - **Only here** (the default, and what to do if they have no opinion): leave the shared file's current behaviour exactly as it is. Add a variant or an option that is off by default, or build the new look in the flow's own file from the shared parts. Then nothing outside the flow changes, and `## Affected` says so.
   - **Everywhere**: a deliberate global change. Every place outside the flow goes into `## Affected` with what must change there and what must stay.

Write the map into the contract's `## Affected` section ([contract.md](contract.md)).

## 2. Before and after, on the screen

For each screen in `## Affected`, compare the base branch with the batch:

1. Base: `git worktree add .git/ards/tmp/base origin/<base>` (production, as fetched), start the app there on a free port with `devCommand`, in the background (open-project.md, section 8) (if it needs installed dependencies, a batch never changes them, so link the main copy's dependency folder into the worktree rather than installing), open the screen, take a screenshot. Hover, focus and, where the screen has them, disabled and pressed states of the affected element too. Your own working copy is not touched. In demo mode (open-project.md, section 7), start the same demo in the base worktree, with another app port and another demo address.
2. Batch: the same screen, the same states, on the running app of this branch.
3. Compare them yourself: size, spacing, colour, text, icon, alignment, states. Keep the screenshots in `.git/ards/tmp/`.
4. A difference where `## Affected` says the place must stay the same, or a difference other than the one it describes: FAIL, with the screen, what differs and the file it comes from.
5. Stop the base app and `git worktree remove .git/ards/tmp/base`.

If the base app cannot start, say so and compare against the code instead (what the shared file renders for that usage); never report a PASS you did not see.

## 3. Old flows still work

Contracts already in the project are a test suite. From the contract library ([setup.md](setup.md)), take every contract whose `## Scope` or `## Affected` lists a file this batch changed, or a file that imports one. Walk their scenarios on the running app of this branch, the same way as the batch's own. A failure is a regression: FAIL, naming the old contract, the scenario and the change that broke it. Scenarios that need the real backend: run what can run on sample data and list the rest as not run.

## 4. The project's own checks

If the project has tests, type checks, Storybook or visual tests, run them. Add none.

## Who blocks what

- `/ards-design`: a regression found here is fixed before the change is saved, or shown to the designer.
- `/ards-pr`: any FAIL from sections 2–4 blocks the pull request; say which screen and which change.
- `/ards-code-review`: runs sections 2–4 again on the wired app; a regression outside the batch's contracts fails the whole pull request.
