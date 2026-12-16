# The batch

A designer rarely changes one thing. Everything they make until they say "open the pull request" is one **batch**: one branch `design/<batch>`, **one commit per contract** (its code and sample data; the message names the contract), and at the end **one pull request** whose description carries every contract. ARDS ships no scripts and commits no file of its own: you work the batch out with `git` and `gh`, as described here. `<base>` is `ards.baseBranch` ([setup.md](setup.md)).

## Read the batch

Do this before every design change and before opening a pull request.

1. **Branch:** `git rev-parse --abbrev-ref HEAD`. On `<base>` there is no batch.
2. **Commits of the batch:** `git log --reverse --no-merges --format='%h %s' origin/<base>..HEAD` (merges from production are not the batch's), and the files of each with `git diff-tree --no-commit-id --name-only -r <sha>`.
3. **Contracts of the batch:** every id named as `(contract <id>)` in those commit messages, plus contracts in `.git/ards/<batch>/contracts/` that no commit names yet (work not saved). Read each from `.git/ards/<batch>/contracts/<id>.md`: its title (name and version), `## Scope`, `## Affected`, and its video: the link on the first line of `.git/ards/<batch>/recordings/<id>.link`, if `/ards-record` made one. A commit belongs to the contract its message names. A batch commit naming a contract with no local file: the contract is lost on this computer; say so, and look for it in the batch's pull request description.
4. **Its pull request:** `gh pr list --head <branch> --state all --json number,state,url,body`. If `gh` is missing or signed out, say that pull requests are not known.
5. **Uncommitted:** `git status --porcelain --untracked-files=all`.
6. **Changed files:** `git diff --name-only origin/<base>...HEAD`.

From that, tell:

| What | How you know | What it means |
| --- | --- | --- |
| **Open batch** | a `design/…` branch with no pull request and no upstream (`git rev-parse --abbrev-ref @{u}` fails) | the next change joins it |
| **CLOSED** | the branch has a pull request, or was pushed | nothing new joins it; only a fix the review of that pull request asked for, as a new commit of that contract |
| **Shared files** | a path in the `## Scope` or `## Affected` of two or more contracts of the batch | walk those contracts' scenarios one right after the other |
| **Files outside every contract** | changed files that no contract of the batch lists in `## Scope` | each must be added to the right contract's Scope, or left out of the pull request |
| **ARDS files in the batch** | any added or changed path under `.ards/`, any video, report or contract file (deleting old ARDS files is fine) | never allowed: remove it from the batch before the pull request |
| **Mixed commits** | a commit whose message names two contracts, or none and changes files of two | those changes can no longer be pulled apart |

Every batch is independent. Other people's pull requests, and the user's own other open ones, are not part of it and are not checked against it: each goes its own way and conflicts are settled when they merge.

## Start a batch

On `<base>`, or when the current batch is CLOSED:

1. Ask once for a short kebab-case name (suggest one from the request, e.g. `sidebar-polish`). The branch `design/<name>` must not exist.
2. Uncommitted changes would move into the new batch: say what they are and ask before saving or stashing them.
3. `git fetch origin <base>`, then `git switch --no-track -c design/<name> origin/<base>` (or local `<base>` without a remote).

Every batch starts from fresh production. `--no-track` matters: a new batch has not gone out and must not look pushed.

## After the pull request

The batch is CLOSED the moment its pull request opens. The next change starts a new batch from fresh production, so the app shows production plus the new batch; changes still waiting in the user's open pull requests are not in it. Tell the user so once. Local contract files stay in `.git/ards/<batch>/contracts/`; a fix the review asks for goes on the closed batch's branch (switch back to it), changes the local file and then the block in the pull request description (`/ards-pr`).

## Keeping up with production

Every skill brings the batch up to date with production when it starts: [open-project.md](open-project.md), section 5.

## Move one change out (split)

When the review fails one contract and the rest pass, the designer may move it to its own pull request. It is their decision.

1. The contract's commits: those whose message names it. Stop if one of them also names another contract. Warn if other commits of the batch touch its Scope files: the revert or the cherry-pick may conflict.
2. Tell the designer the plan and ask. The working tree must be clean.
3. `git switch --no-track -c design/<id> origin/<base>`, `git cherry-pick <its commits, oldest first>`.
4. `git switch <batch branch>`, `git revert --no-edit <its commits, newest first>`. Never rewrite pushed history (no rebase, no force-push).
5. Move its local files from `.git/ards/<batch>/` to `.git/ards/<id>/` (the new batch's folder).
6. Remove the contract's block from the batch's pull request description (`/ards-pr`); it goes into the new pull request's description when that one opens.
7. On a conflict: stop, `git cherry-pick --abort` / `git revert --abort`, switch back and tell the designer.

## The pull request description

Title: as the project's rules require ([repo-rules.md](repo-rules.md)); with no rules, `Design: <name>` for one contract, `Design: N changes — <name>, <name>…` for several. Base: `<base>`. Write the body to `.git/ards/reports/pr-body.md`, inside the project's pull request template if it has one, with the ticket link where the rules want it:

The description is for the developer: short, plain, and complete. It says what was done and what to wire; the contracts follow, folded.

```markdown
<the Jira task link, where and how the project's rules want it>

## What was done
1. **<name> · v<N>** — <the contract's first paragraph, in one or two sentences>
2. …

## What to wire
Sample data first: every sample file listed here must be replaced before the review can pass.
### 1. <name>
<the contract's `## Integration` section>

## Checked
- Scenarios walked in the app: <N of M per contract; which need the real backend>
- Tests: <the tests added or updated, by scenario ID; "look only, no change in behaviour" when none were needed>
- Project checks: <which ran and the result>
- Other screens: <"nothing outside the flows changed", or what was checked and the result>
- Videos and screenshots (attached to <KEY-n>): [<id> video](<link>), [<screen> before/after](<link>)

## Review
The scenarios below are how each flow must work. Those that run without the backend are covered by tests in this pull request; the rest are listed under "Tests to add after wiring" in What to wire. <only when a sample file or logic is left to wire: "The automated review will stay red until the sample data is replaced and the logic is wired; that is expected."> The contracts belong to the designer — do not edit them; if one is wrong, ask the designer.

## Contracts
<details>
<summary><name> · v<N></summary>

<!-- ards:contract id=<id> v=<N> -->
<the whole contract file>
<!-- /ards:contract -->

</details>
```


A contract never goes into the repository; this description is where it is published. The description is text only: no uploaded images or videos — those are attachments of the Jira task, linked from here ([repo-rules.md](repo-rules.md)).

**Writing it again** (a later fix, a contract moved out): read the current description first (`gh pr view <number> --json body --jq .body`) and replace only the part ARDS wrote. Keep every block another tool manages, as it is and where it is — text between a pair of HTML comment markers that is not `ards:contract` (an automated review's verdict, for example `<!-- newo-review start -->` … `<!-- newo-review end -->`), and anything the project's template or bots added. Never write such a marker of another tool yourself.
