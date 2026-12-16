# The batch

A designer rarely changes one thing. Everything they make until they say "open the pull request" is one **batch**: one branch `design/<batch>`, **one commit per contract** (its code and sample data; the message names the contract), and at the end **one pull request** whose description carries every contract. ARDS ships no scripts and commits no file of its own: you work the batch out with `git` and `gh`, as described here. `<base>` is `ards.baseBranch` ([setup.md](setup.md)).

## Read the batch

Do this before every design change and before opening a pull request.

1. **Branch:** `git rev-parse --abbrev-ref HEAD`. On `<base>` there is no batch.
2. **Parent:** `git config --get branch.<branch>.ardsParent`. If set, the batch is **stacked** on that branch; otherwise its parent is `<base>`. The chain is the parent, its parent, and so on.
3. **Commits of the batch:** `git log --reverse --no-merges --format='%h %s' $(git merge-base HEAD <parent>)..HEAD`, and the files of each with `git diff-tree --no-commit-id --name-only -r <sha>`.
4. **Contracts of the batch:** every id named as `(contract <id>)` in those commit messages, plus contracts in `.git/ards/<batch>/contracts/` that no commit names yet (work not saved). Read each from `.git/ards/<batch>/contracts/<id>.md`: its title (name and version), `## Scope`, `## Affected`, and its video: the link on the first line of `.git/ards/<batch>/recordings/<id>.link`, if `/ards-record` made one. A commit belongs to the contract its message names. A batch commit naming a contract with no local file: the contract is lost on this computer; say so, and look for it in the batch's pull request description.
5. **Pull requests:** `gh pr list --state all --limit 200 --json number,state,headRefName,baseRefName,url,author,body`. Their contracts are the `ards:contract` blocks in the body ([setup.md](setup.md)). If `gh` is missing or signed out, say that open pull requests are not known.
6. **Uncommitted:** `git status --porcelain --untracked-files=all`.

From that, tell:

| What | How you know | What it means |
| --- | --- | --- |
| **Open batch** | a `design/…` branch with no pull request and no upstream (`git rev-parse --abbrev-ref @{u}` fails) | the next change joins it |
| **CLOSED** | the branch has a pull request, or was pushed | nothing new joins it; only a fix the review of that pull request asked for, as a new commit of that contract |
| **Inherited contracts** | contracts in open pull requests of branches in the chain | visible in the app, not part of this batch; never change them here |
| **Other open pull requests** | open pull requests with contracts, outside the chain | not in the app; never part of this batch |
| **SYNC** | the parent's pull request is `MERGED` | catch up (below) |
| **Parent closed without merging** | the parent's pull request is `CLOSED` | its changes are still in this branch; ask the designer: revert them here, or reopen that pull request. Never sync |
| **Shared files** | a path in the `## Scope` or `## Affected` of two or more contracts of the batch | walk those contracts' scenarios one right after the other |
| **Files outside every contract** | changed files that no contract of the batch lists in `## Scope` | each must be added to the right contract's Scope, or left out of the pull request |
| **ARDS files in the batch** | any added or changed path under `.ards/`, any video, report or contract file (deleting old ARDS files is fine) | never allowed: remove it from the batch before the pull request |
| **Mixed commits** | a commit whose message names two contracts, or none and changes files of two | those changes can no longer be pulled apart |

## Start a batch

On `<base>`, or when the current batch is CLOSED:

1. Ask once for a short kebab-case name (suggest one from the request, e.g. `sidebar-polish`). The branch `design/<name>` must not exist.
2. Uncommitted changes would move into the new batch: say what they are and ask before saving or stashing them.
3. Find what to start from: the designer's **newest open** pull request whose branch starts with `design/` (author = `gh api user --jq .login`). `git fetch origin <base> <that branch>`.
   - There is one: `git switch --no-track -c design/<name> <that branch>`, then `git config branch.design/<name>.ardsParent <that branch>`. The new batch is **stacked**: the app keeps showing every earlier change, the new batch holds only the new ones. Tell the designer in one line: "your changes from PR #N stay visible; this batch will hold only the new ones".
   - There is none: `git switch --no-track -c design/<name> origin/<base>` (or local `<base>` without a remote).

`--no-track` matters: a new batch has not gone out and must not look pushed.

## After the pull request

The batch is CLOSED the moment its pull request opens. Stay on its branch, so the app goes on showing every change. The next change starts a new batch stacked on it. Local contract files stay in `.git/ards/<batch>/contracts/`; a fix the review asks for changes the local file and then the block in the pull request description (`/ards-pr`).

## Catch up after the parent is merged (SYNC)

Only when GitHub says the parent's pull request is `MERGED`. Show the plan, ask, then:

1. `git fetch origin <base>` and `git merge --no-edit origin/<base>` into the batch branch (a merge commit; history is kept). If the parent itself had a parent whose pull request is still open, merge and re-parent to that branch instead of `<base>`.
2. Re-parent: `git config --unset branch.<branch>.ardsParent` (or set it to the grandparent).
3. If this batch has an open pull request based on the old parent: `gh pr edit <number> --base <new base>`.
4. Push on the designer's yes.

## Move one change out (split)

When the review fails one contract and the rest pass, the designer may move it to its own pull request. It is their decision.

1. The contract's commits: those whose message names it. Stop if one of them also names another contract. Warn if other commits of the batch touch its Scope files: the revert or the cherry-pick may conflict.
2. Tell the designer the plan and ask. The working tree must be clean.
3. `git switch -c design/<id> <parent>` (copy `ardsParent` if the batch is stacked), `git cherry-pick <its commits, oldest first>`.
4. `git switch <batch branch>`, `git revert --no-edit <its commits, newest first>`. Never rewrite pushed history (no rebase, no force-push).
5. Move its local files from `.git/ards/<batch>/` to `.git/ards/<id>/` (the new batch's folder).
6. Remove the contract's block from the batch's pull request description (`/ards-pr`); it goes into the new pull request's description when that one opens.
7. On a conflict: stop, `git cherry-pick --abort` / `git revert --abort`, switch back and tell the designer.

## The pull request description

Title: `Design: <name>` for one contract, `Design: N changes — <name>, <name>…` for several. Base: the parent batch's branch while its pull request is open, otherwise `<base>`. Write the body to `.git/ards/reports/pr-body.md`:

```markdown
> Stacked on #N (`design/<parent>`): merge #N first. This pull request shows only the changes below.   ← only when stacked

This pull request carries N design changes, one commit each, in the order they were made. Their contracts are at the end of this description.

| # | Change | Contract | Video |
| --- | --- | --- | --- |
| 1 | <name> · v<N> | [<id>](#contract-<id>) | the link from `.git/ards/<batch>/recordings/<id>.link`, or — |

## What changed
### 1. <name> · v<N>
<the contract's first paragraph>

## What was replaced
### 1. <name>
<the contract's `## Replaced` section>

## Checked outside the flows
<every contract's `## Affected`, and the result of the before-and-after and old-contract checks ([impact.md](impact.md))>

## What the developer wires
Sample data first: every sample file listed here must be replaced before the review can pass.
### 1. <name>
<the contract's `## Integration` section>

## Shared files            ← only when there are any
- `path` — <contract ids>

## Review
Run `/ards-code-review` after wiring: it walks every scenario of every contract below on the wired screen and gives a verdict per contract. If one contract fails, it can be moved to its own pull request and the rest merged. Do not edit the contracts below; they belong to the designer.

## Contracts

<a id="contract-<id>"></a>
<!-- ards:contract id=<id> v=<N> -->
<the whole contract file>
<!-- /ards:contract -->
```

A contract never goes into the repository; this description is where it is published.
