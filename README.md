# ARDS — Agentic Ready Design System

A Claude Code plugin that lets a designer or PM change the interface of an existing project — from a single button to a whole new screen — without touching business logic. Every change gets a **contract** that says what was replaced and how the flow must work; the developer's work is then reviewed against that contract, scenario by scenario.

**ARDS is only a set of skills.** It has no scripts, no hooks, no packages and no demo app, and it installs nothing into a project. It does not care how the project is built: any framework, any component library, any styling. The agent makes the change with what the project already has and writes it into the contract.

## How it works

1. **A designer or PM** runs `/ards-init` in the project and describes the change in their own words — anything from "replace the Save button" to "add a Filters button that opens a drawer, and the choice in the drawer changes the agents list". `/ards-design` makes the change with static data instead of the backend and writes **one contract for the flow**. The designer can go on with the next change and the next: they collect in one **batch**, and when the designer says so, `/ards-pr` opens **one pull request** for all of them.
2. **The developer** sees the whole flow in the pull request, what was replaced, and the contract's `Integration` section: which calls to wire and which sample data to replace with real data. They wire the logic.
3. **`/ards-code-review`** checks that every replacement is in place and walks every scenario of every contract, in order, on the wired screen. The result is PASS or FAIL with reasons, per contract and overall. If one change fails, the designer can move it to its own pull request and the rest merges. A person decides on the merge.
4. **`/ards-record`** records a video: the contract's whole flow, scenario by scenario.

## Skills

| Skill | Who | What it does |
| --- | --- | --- |
| `/ards-init` | anyone | creates `.ards/` in the project: how the app is run, the base branch, the role, the designers list |
| `/ards-design` | designer / PM | makes a UI change with sample data, writes or updates the flow's contract, saves it to the batch as one commit |
| `/ards-pr` | designer / PM | checks the whole batch, opens its one pull request; moves a failed change out into its own |
| `/ards-code-review` | developer | checks the contracts and walks their scenarios on the wired app; verdict per contract |
| `/ards-record` | designer / PM | records a video of a contract's flow |

## The contract

Components affect each other: a new button opens a drawer, the drawer changes a filter, the filter changes a list. So a contract is written not for one element or one state, but for the whole flow. It is the file `.ards/contracts/<id>.md`:

- a title with the version `· vN` and a paragraph on what changed in this version;
- `## Scope` — the files the flow runs through;
- `## Replaced` — where, what was there before, what is there now;
- `## Integration` — what the developer wires: calls, errors, replacing the sample data;
- `## Acceptance scenarios` — an "ID | action | what is seen" table, in the order of the flow;
- `## Verification` — how to run the scenarios and where to control slow and failed responses.

If a change extends a flow that already has a contract, that contract gets the next version instead of a second one being written. Format and rules: [contract.md](skills/ards-design/references/contract.md); a full example: [example-contract.md](skills/ards-design/references/example-contract.md).

## Several changes, one pull request

Everything a designer makes until they say "open the pull request" is one **batch**:

| | |
| --- | --- |
| Branch | one, `design/<batch>` |
| Commits | one per contract: its code, sample data, contract and video together, saved locally when the designer approves the change |
| Pull request | one, opened at the end by `/ards-pr` after checking all the changes together; the description lists every change, what was replaced and every `Integration` section. Then the batch is **closed** |
| After the pull request | the working copy stays on the batch's branch, so the app keeps showing every change |
| Next change | a new batch **stacked** on the newest open one: the app shows everything, the new batch and its pull request hold only the new changes |
| One change fails review | `/ards-pr` moves it to its own branch `design/<id>`; revert commits on the batch branch, the rest merges |

The agent does all of this with plain `git` and `gh`: [batch.md](skills/ards-design/references/batch.md).

## The boundaries

- **The project is what it is.** The change is made with the components, styles and conventions the project already has.
- **No new dependencies.** A design change never adds a package or library; the review fails if a design commit touches a dependency manifest or lock file.
- **Interface, not business logic.** The designer builds markup, text, local UI state (an open drawer, a selected filter) and navigation entries. Everything that comes from the backend is shown with sample data from a `<Name>.sample.<ext>` file next to the component. API calls, saving, permissions and route guards are wired by the developer — all of it is listed in `Integration`. The review will not pass while any file still uses sample data.
- **Contracts belong to designers.** Only people listed in `designers` in `.ards/config.json` change them; the review checks commit authors.

## Installation

```bash
claude --plugin-dir /path/to/ARDS
```

Then, in the project: `/ards-init`.

## What appears in the project

```
.ards/
  config.json            how the app is run, base branch, designers list
  local.json             the role on this machine (not committed)
  contracts/<id>.md      one contract per flow
  recordings/<id>.mp4    video of the flow; committed with its change
  reports/, tmp/         (not committed)
```

Nothing else: no config files, no components, no packages.

## What the agent needs

- `git`, and `gh` signed in for pull requests.
- A browser tool in the session to open the running app and walk scenarios (any: a built-in browser, a browser MCP server, a browser CLI). For `/ards-record`, one that can record video. ARDS does not install either; without a browser tool, scenarios are reported as SKIPPED.

## Limitations

- Every check is done by the agent following the skills, not by a script, so results are the agent's reading of the code and the screen, recorded in `.ards/reports/review.md`.
- Appearance is not compared pixel by pixel: the review checks what was replaced and how the flow behaves.
- The role is stored in a local file, so it guards contracts against accidental edits, not deliberate ones. The real boundary is the review's check of commit authors against `designers` and, optionally, `CODEOWNERS`.
- The review's verdict is a recommendation. Merging and posting comments on the pull request stay with a person.
