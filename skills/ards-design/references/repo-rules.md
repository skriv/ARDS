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

## A ticket in Jira (or another tracker)

When the rules need a ticket:

1. Ask: "Is there a Jira task for this?" One batch is one task and one pull request.
2. **The user gives a key or a link:** read the task's title through the Atlassian connector (or ask the user for the exact title if it is not connected).
3. **There is none:** draft one from the batch's contracts and show it:
   - project: the one the last merged pull requests use most (say which; the user may choose another);
   - type: Task, unless the project's tasks show another habit;
   - title: `[FE] <screen>: <what changed>` in the style of recent tasks;
   - description: what changed and why, what was replaced, what the developer must wire (each contract's Integration), and that the contracts will be in the pull request.
   Create it through the Atlassian connector only on the user's yes. Without the connector: ask the user to connect Atlassian in Claude's settings, or to create the task and paste its key.
4. Put the key and the link into the title and description exactly as the rules say. Never invent a key.
5. After the pull request opens, offer to add a comment with its link to the task; add it only on the user's yes.

Creating a task, commenting on it and opening the pull request are each actions for other people to see: each needs its own yes.
