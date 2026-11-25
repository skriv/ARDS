---
name: ards-pr
description: Open the one pull request of an ARDS design batch — every change a designer or PM made with /ards-design since the batch began (one commit and one contract each) — after checking the whole batch together, with a description built from every contract. Also moves one change out of the batch into its own pull request when its review fails. Use for "/ards-pr", "open the PR", "open the pull request", "that's all, send it to the developer", "move the log-out change to its own PR".
---

# Open the batch's pull request

A batch is everything a designer made with `/ards-design` until they said "open the pull request": one branch `design/<batch>`, one commit per contract. Until now it stayed on this computer. This skill sends it out as **one** pull request.

`<ARDS>` is the plugin root: two levels above this file. Run from the project root. Speak the user's language, in plain words.

## Open the pull request

1. **Look at the batch.** `node <ARDS>/scripts/batch.mjs status`. Tell the designer in a few lines what will go out: each change by name and version, with its video if it has one.
   - On `baseBranch` itself, or no contract on the branch: there is no batch; say so and stop.
   - **CLOSED** (the batch already has a pull request): do not open a second one. Push new commits of that batch, if any, so its pull request updates, then go to step 5.
   - **Inherited / other open pull requests:** those contracts are not part of this batch and must not appear in it. **Stacked** (`status` says "stacked on …"): this pull request goes into the parent batch's branch, not `baseBranch`, so it shows only this batch; say so ("it can be merged after #N"). If `status` warns that this batch also changes one of them, stop and tell the designer: merge that pull request first, or move the change there.
   - **Uncommitted changes** that belong to a contract: ask whether to save them to the batch first (`/ards-design` step 8). Others: ask what they are; never send them silently.
   - **Changed files outside every contract** (WARN): each one must belong to some change. Add it to the right contract's `## Scope` (that contract's commit), or leave it out of the pull request; ask if unclear.
   - **Commits that change several contracts** (WARN): fine to send, but tell the designer those changes can no longer be pulled apart later.
2. **Check the whole batch together** — changes can break each other even when each passed alone:
   - `node <ARDS>/scripts/validate-contract.mjs` (every contract), `node <ARDS>/scripts/static-check.mjs --phase design`, the project's build;
   - walk the scenarios of every contract in the running app with `agent-browser`, in batch order, as `/ards-design` step 6 does. For **shared files** listed by `status`, walk the contracts that share them one right after the other.
   - Anything FAIL: fix it in the change it belongs to (a new commit for that contract) or tell the designer. A FAIL in a file no contract lists blocks the whole pull request; say which file.
3. **Build the description.** `node <ARDS>/scripts/batch.mjs pr-body` writes the title and the body to `.ards/reports/pr-body.md`: a table of the changes with links to each contract and video, what each version changed, and every `## Integration` section — what the developer must wire. Add open product questions from the work, if any, under "Open questions".
4. **Ask once**: "Open the pull request '<title>' into `<baseBranch>` with N changes?" On yes:
   - push the batch branch (`git push -u origin design/<batch>`);
   - open the pull request into the base `pr-body` names — the parent batch's branch while its pull request is open, otherwise `<baseBranch>` (`gh pr create --base <base> --title "<title>" --body-file .ards/reports/pr-body.md`) — and end the body with the attribution line your instructions require.
   Then give the designer the link and say what happens next: the developer wires the logic and runs `/ards-code-review`, which gives a verdict per change.
5. **Close the batch, right away, without asking.** `node <ARDS>/scripts/batch.mjs finish` confirms the batch is out and **keeps the working copy on its branch**, so the app goes on showing every change the designer made. The batch now has a pull request, so `status` reports it CLOSED, and the next `/ards-design` request starts a new batch stacked on it (`batch.mjs start`) — the contracts of this pull request stay visible but never ride along. Tell the designer: "the pull request is open; the app still shows all your changes; the next change starts a new batch". A fix the review asks for goes into this branch as a new commit of that contract; push it and the pull request updates.

## Move one change out

When `/ards-code-review` marks one contract FAIL and the rest pass, the designer may move that change to its own pull request so the rest can merge. It is their decision; never do it on your own.

1. `node <ARDS>/scripts/batch.mjs split <id>` prints the plan: a new branch `design/<id>` from `baseBranch` with that contract's commits, and revert commits on the batch branch. It stops when a commit also changes another contract, and warns when other commits touch the same files.
2. Tell the designer the plan in plain words and ask. On yes: `batch.mjs split <id> --apply` (the working tree must be clean).
3. Re-run the batch check (step 2 above) on the batch branch: the remaining changes must still pass without the one that left. Push the batch branch; the open pull request updates.
4. The moved change waits on `design/<id>`; it goes out as its own pull request with this skill when it is fixed (run the steps above on that branch).

## Notes

- Pushing and opening the pull request need the designer's yes, every time. Posting anything else (comments, the video elsewhere) needs its own yes.
- Never rewrite the batch's history once pushed (no rebase, no force-push); moving a change out uses revert commits for that reason.
- **Stacked pull requests:** merge them in order, the parent first. When a parent is merged, `status` on the child shows SYNC: `batch.mjs sync` merges `baseBranch` in, re-parents the batch and retargets its pull request — show the plan and ask before `sync --apply`, then push.
- If the project has no remote or `gh` is not signed in, stop after step 3: give the designer the branch name and `.ards/reports/pr-body.md` to open the pull request by hand. Without `gh`, `status` cannot see pull requests; a pushed branch still counts as CLOSED.
