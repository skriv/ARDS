---
name: ards-pr
description: Open the one pull request of an ARDS design batch — every change a designer or PM made with /ards-design since the batch began (one commit and one contract each) — after checking the whole batch together and what it may break elsewhere, with a description that carries every contract and video link (no ARDS file goes into the repository). Also moves one change out of the batch into its own pull request when its review fails. Use for "/ards-pr", "open the PR", "open the pull request", "that's all, send it to the developer", "move the log-out change to its own PR".
---

# Open the batch's pull request

A batch is everything a designer made with `/ards-design` until they said "open the pull request": one branch `design/<batch>`, one commit per contract. Until now it stayed on this computer, its contracts in `.git/ards/<batch>/contracts/`. This skill sends it out as **one** pull request: the commits carry only the project's code, and the contracts and video links go into the description. No ARDS file ever goes into the repository.

There are no scripts and no setup step: read [../ards-design/references/setup.md](../ards-design/references/setup.md), then read and change the batch with `git` and `gh` as [../ards-design/references/batch.md](../ards-design/references/batch.md) describes. Run from the project root. Speak the user's language, in plain words.

## Open the pull request

1. **Read the batch** (batch.md, "Read the batch"). Tell the designer in a few lines what will go out: each change by name and version, with its video if it has one.
   - On `baseBranch` itself, or no contract on the branch: there is no batch; say so and stop.
   - **CLOSED** (the batch already has a pull request): do not open a second one. Push new commits of that batch, if any, on the designer's yes, so its pull request updates; then stop.
   - **Inherited / other open pull requests:** those contracts are not part of this batch and must not appear in it. **Stacked:** this pull request goes into the parent batch's branch, not `baseBranch`, so it shows only this batch; say so ("it can be merged after #N"). If this batch also changes one of those contracts, stop and tell the designer: merge that pull request first, or move the change there.
   - **Uncommitted changes** that belong to a contract: ask whether to save them to the batch first (`/ards-design` step 8). Others: ask what they are; never send them silently.
   - **Changed files outside every contract:** each one must belong to some change. Add it to the right contract's `## Scope` (that contract's commit), or leave it out of the pull request; ask if unclear.
   - **ARDS files in the batch** (anything under `.ards/`, a contract, video or report in a commit): remove them from the batch before going on — a new commit that deletes them, or, while nothing is pushed, by amending the commit that added them, on the designer's yes.
   - **Mixed commits:** fine to send, but tell the designer those changes can no longer be pulled apart later.
2. **Check the whole batch together** — changes can break each other even when each passed alone:
   - the layout of every contract ([contract.md](../ards-design/references/contract.md), "Check the layout");
   - the batch changes no dependency manifest or lock file (`git diff --name-only <parent>...HEAD`);
   - the project's own build and checks, if it has them;
   - walk the scenarios of every contract in the running app, in batch order, as `/ards-design` step 6 does. For **shared files**, walk the contracts that share them one right after the other.
   - **outside the flows** ([impact.md](../ards-design/references/impact.md), sections 2–4), for the whole batch: rebuild the impact map from the batch's diff (two changes may share a component neither marked as shared), screenshots before and after of every affected screen against the parent, and the scenarios of older contracts that use a changed file. A regression blocks the pull request; say which screen and which change.
   - Anything that fails: fix it in the change it belongs to (a new commit for that contract) or tell the designer. A failure in a file no contract lists blocks the whole pull request; say which file.
3. **Write the description** to `.git/ards/reports/pr-body.md` (batch.md, "The pull request description"): the table of changes with each video's link (the one the designer gave with `/ards-record`; never invent one), what each version changed, what was replaced, what was checked outside the flows, every `## Integration` section — what the developer must wire — and, at the end, every contract whole in its `ards:contract` block. Add open product questions from the work, if any, under "Open questions".
4. **Ask once**: "Open the pull request '<title>' into `<base>` with N changes?" On yes:
   - push the batch branch (`git push -u origin design/<batch>`);
   - open the pull request (`gh pr create --base <base> --title "<title>" --body-file .git/ards/reports/pr-body.md`) and end the body with the attribution line your instructions require.
   Then give the designer the link and say what happens next: the developer wires the logic and runs `/ards-code-review`, which gives a verdict per change.
5. **The batch is now CLOSED.** Stay on its branch, so the app goes on showing every change the designer made. Tell the designer: "the pull request is open; the app still shows all your changes; the next change starts a new batch". A fix the review asks for goes into this branch as a new commit of that contract; if it changes the contract, update `.git/ards/<batch>/contracts/<id>.md`, write the description again and, on the designer's yes, push and `gh pr edit <number> --body-file .git/ards/reports/pr-body.md`.

## Move one change out

When `/ards-code-review` marks one contract FAIL and the rest pass, the designer may move that change to its own pull request so the rest can merge. It is their decision; never do it on your own.

1. Work out the plan (batch.md, "Move one change out"): a new branch `design/<id>` with that contract's commits, and revert commits on the batch branch.
2. Tell the designer the plan in plain words and ask. On yes, do it.
3. Re-run the batch check (step 2 above) on the batch branch: the remaining changes must still pass without the one that left. Write the description again without that contract. On the designer's yes, push the batch branch and update the description; the open pull request updates.
4. The moved change waits on `design/<id>`; it goes out as its own pull request with this skill when it is fixed.

## Notes

- Pushing, opening the pull request and editing its description need the designer's yes, every time. Posting anything else (comments, the video elsewhere) needs its own yes.
- Never rewrite the batch's history once pushed (no rebase, no force-push); moving a change out uses revert commits for that reason.
- **Stacked pull requests:** merge them in order, the parent first. When a parent is merged, the child needs to catch up (batch.md, SYNC) — show the plan and ask first, then push.
- If the project has no remote or `gh` is not signed in, stop after step 3: give the designer the branch name and `.git/ards/reports/pr-body.md` (its full path) to open the pull request by hand, pasting the file into the description. Without `gh` you cannot see pull requests; a pushed branch still counts as CLOSED.
