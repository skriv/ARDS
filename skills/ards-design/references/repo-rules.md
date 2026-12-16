# The repository's own rules

Projects have their own rules for pull requests: a ticket key in the title, a link in the description, a commit format, hooks that run tests. ARDS does not carry any company's rules; it reads the project's and follows them. `/ards-pr` does this before writing the pull request.

## Find the rules

Read, in the project:

- CI checks of pull requests: `.github/workflows/*` that run on `pull_request` / `pull_request_target` and check the title or the body (a regular expression, `action-semantic-pull-request`, a required link);
- the pull request template: `.github/pull_request_template.md`, `.github/PULL_REQUEST_TEMPLATE/`, `docs/pull_request_template.md`;
- `CONTRIBUTING.md`, `CLAUDE.md`, `AGENTS.md`, the README's contribution part;
- commit-message rules: `commitlint` config, `.husky/commit-msg`, `.gitmessage`;
- hooks: `.husky/`, `.pre-commit-config.yaml`, `lefthook.yml`;
- the last few merged pull requests' titles and branch names (`gh pr list --state merged --limit 10 --json title,headRefName,body`), to see how the rules are used.

Tell the user in one or two plain lines what the project requires.

## Follow them

- **Title and description:** build them as the rules say; the ARDS description (batch.md) goes inside the project's template, in its sections, or below it.
- **Commit messages:** if the project enforces a format, use it and keep ` (contract <id>)` at the end, so ARDS can still tell which change a commit belongs to. Otherwise `Design: <what changed> (contract <id>)`.
- **Types** for conventional titles: `feat` for something new, `style` when only the look changes, `fix` for a correction.
- **Hooks:** never skip them (no `--no-verify`, no environment variable that turns them off). If a hook fails, say in plain words what failed and fix it if it is part of the change; otherwise tell the user whom to ask.
- **Branch names** stay `design/<name>`, unless a rule actually checks branch names; then follow it and keep the batch's name in it.

## The Jira task

Every batch has **one Jira task**, whether or not the project's rules ask for one: the task is where the product side reads the change, and where its contract, videos and screenshots live. One batch is one task and one pull request.

1. Ask: "Is there a Jira task for this?"
2. **The user gives a key or a link:** read the task through the Atlassian connector. Offer to add the batch's contracts to it as one comment (see below); add it on yes.
3. **There is none:** draft one and show it:
   - project: the one the last merged pull requests use most (say which; the user may choose another);
   - type: Task, unless the project's tasks show another habit;
   - title: `[FE] <screen>: <what changed>` in the style of recent tasks;
   - description: a short summary (what changed and why, in two or three sentences), then **every contract of the batch, whole**, each under its own heading.
   Create it through the Atlassian connector only on the user's yes. Without the connector: ask the user to connect Atlassian in Claude's settings, or to create the task and paste its key; then give them the contracts to paste.
4. Put the key and the link into the pull request's title and description exactly as the project's rules say; with no rules, put the link on the description's first line. Never invent a key.
5. **When a contract changes** later (a fix the review asked for, a new version), update it in the task too — the description, or the contracts comment — on the user's yes, so the task and the pull request always carry the same contract.
6. After the pull request opens, offer to add a comment with its link to the task; add it only on the user's yes.

Remember the task for the batch: `git config branch.<batch branch>.ardsJira <KEY-n>`.

## Videos and screenshots go to the Jira task

Nothing but text goes into a pull request. Every video of the batch (`/ards-record`) and the screenshots that show the change — the changed screens, and the before-and-after pairs of the check outside the flows ([impact.md](impact.md)) when they show a difference — are **attached to the batch's Jira task**, and the pull request links to them there.

1. The task must exist (above). Without a tracker, or without the Atlassian connector, keep the files in `.git/ards/<batch>/` and tell the user to attach them to the task by hand; the pull request then links to the task only.
2. Name files so they can be told apart: `<contract id>.mp4`, `<contract id>-<screen>.png`, `<screen>-before.png` / `<screen>-after.png`.
3. Ask once for the whole set: "Attach N files to <KEY-n>? (list)". On yes, attach each with the Atlassian connector's attachment upload (it gives a command that uploads the file, then attaches it to the task).
4. Read the task's attachments (`getJiraIssue` with the `attachment` field) and write each file's link on the first line of `.git/ards/<batch>/recordings/<file>.link`: `https://<site>/rest/api/3/attachment/content/<attachment id>`. The links open only for people signed in to Jira — that is intended.
5. Before attaching, look at every file: only sample or test data, never real customer data, never a secret on screen. If in doubt, do not attach; tell the user.

Creating a task, attaching files, commenting on it and opening the pull request are each actions for other people to see: each needs its own yes.
