# Setup on the fly

ARDS has no setup step and puts **no file of its own into the repository**. Every skill starts by working out what it needs, here, and remembers it only on this computer. Read this before anything else, then [open-project.md](open-project.md): finding, downloading, updating and starting the project.

## What lives where

| What | Where | Reaches GitHub |
| --- | --- | --- |
| A contract while its batch is open | `.git/ards/<batch>/contracts/<id>.md` | no |
| A contract once the pull request is open | the pull request description, in an `ards:contract` block (below) | yes, as pull request text |
| Videos and screenshots | `.git/ards/<batch>/recordings/`, then attached to the batch's Jira task ([repo-rules.md](repo-rules.md)) | as attachments of the Jira task; the pull request has only links |
| Review report, pull request body, screenshots, base-branch worktree | `.git/ards/reports/`, `.git/ards/tmp/` | no |
| Contracts read from earlier pull requests | `.git/ards/library/<id>.md` (a cache) | no |
| Settings | local git config: `ards.devCommand`, `ards.devUrl`, `ards.baseBranch`, `ards.demoCommand`, `ards.demoUrl`; the batch's task: `branch.<batch branch>.ardsJira` | no |
| Which commit belongs to which contract | the commit message `Design: <what changed> (contract <id>)` | yes, as the commit message |

`<batch>` is the batch branch's name without `design/` (batch.md), so each batch keeps its own contracts and videos; `reports`, `tmp` and `library` are not batch names. `.git/ards/` is `$(git rev-parse --git-common-dir)/ards/`: inside the git folder, so it is never committed or pushed and needs no `.gitignore` line. Never write an ARDS file anywhere else in the project, and never commit one.

## Is ARDS up to date

This copy of ARDS is version **0.5.1**. Once a day (remember the date in `git config --global ards.lastVersionCheck`), read the newest: `gh api repos/skriv/ARDS/contents/.claude-plugin/plugin.json --jq .content | base64 -d`, field `version`. If it is newer, say one line: "A new version of ARDS is out (X). Update?" — the plugin: `/plugin marketplace update ards` and `/plugin update ards@ards`; copied skills: download the ARDS ZIP again and replace the `ards-*` folders in `~/.claude/skills/`. If the check fails (no access, no network), say nothing. An organisation-managed plugin updates itself: skip the check if the user says so.

## Is Jira connected

At the start of `/ards-design`, `/ards-record` and `/ards-pr`, check the Atlassian connector without asking: its tools are present and listing the accessible Atlassian sites works. If it works, say nothing. If not, say one line: "To create the Jira task later, turn on Atlassian in Claude's settings → Connectors and sign in; you can keep working meanwhile." No restart is needed for it. Never block the design work on it; `/ards-pr` needs it only for the Jira task and the attachments (see repo-rules.md).

## Work out the settings

Read each with `git config --get ards.<name>`. When it is missing, find it, tell the user in one line what you found, and save it with `git config ards.<name> "<value>"`:

- **`devCommand` and `devUrl`**: how the app starts for development and the address it opens at — from the project's run scripts and dev server config first, then its README (a README can be out of date: a command it names must exist in the scripts). In a monorepo with several apps, pick the one the request is about and ask if unclear. If you cannot tell, ask once; do not guess. The first time you open `devUrl`, check it is really this project; if another app answers, find the right address.
- **`baseBranch`**: `git symbolic-ref --short refs/remotes/origin/HEAD` without `origin/`, otherwise `main`.

The user can change any of them by saying so; overwrite the git config value.

## The role

The skill that was called is the role: `/ards-design`, `/ards-record` and `/ards-pr` work for a designer or PM; `/ards-code-review` works for a developer. Nothing is stored.

## Who may change a contract

A contract belongs to the designer who opened its pull request. Before the pull request it exists only on their computer. After, it is the `ards:contract` block in the description, and only the pull request's author edits it. `/ards-code-review` checks the description's edit history; a developer never edits an `ards:contract` block. If a contract is wrong, it goes back to the designer.

## Contracts in the pull request description

`/ards-pr` writes every contract of the batch into the description, whole, between markers, so any skill can read it back:

```markdown
<!-- ards:contract id=agents-filters v=2 -->
# Agents filters contract · v2
…the whole contract…
<!-- /ards:contract -->
```

To read them: `gh pr view <number> --json body --jq .body`, and take the text between each pair of markers.

## The contract library

Earlier contracts are needed for a new version of a flow and to re-check old flows when a shared file changes ([impact.md](impact.md)). Find them:

1. Local: every `.git/ards/*/contracts/`.
2. Pull requests: `gh pr list --state all --limit 500 --search "ards:contract in:body" --json number,state,mergedAt,headRefName,body`. Take every block. For each id, the current version is the highest `v` among **merged** pull requests; a newer one in an open pull request is not merged yet — say so in one line, it does not block anything. Ignore closed, unmerged pull requests.
3. Cache them as `.git/ards/library/<id>.md`, with the pull request number in a first-line comment.

Without `gh`, or signed out, only local contracts are known; say so.

## A project that already has `.ards/` committed

An older ARDS version committed `.ards/config.json`, `.ards/contracts/` and videos. Do not touch them without asking. Offer once: copy the contracts to `.git/ards/library/`, take the settings from `config.json` into git config, and remove `.ards/` from the repository in its own commit ("Remove ARDS files from the repository"), on the user's yes.
