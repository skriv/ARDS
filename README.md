# ARDS — Agentic Ready Design System

ARDS is a Claude Code plugin for designers and PMs. You describe a change to the interface in your own words, Claude makes it in the project's code, and writes a **contract**: what was replaced and how it must work. A developer then connects the real data, and Claude checks their work against the contract.

**ARDS is only a set of skills.** No scripts, no packages, no demo app. It installs nothing into your project and works with any project: any framework, any component library.

## Install

In Claude Code:

```
/plugin install ards --marketplace skriv/ARDS
```

To get a newer version later:

```
/plugin marketplace update ards
/plugin update ards@ards
```

Then restart Claude Code. To try a local copy without installing: `claude --plugin-dir /path/to/ARDS`.

## Quick start

Open the project in Claude Code and type:

| Step | Who | Type | What happens |
| --- | --- | --- | --- |
| 1 | anyone, once per project | `/ards-init` | Claude finds how the app is started, asks your role and creates the `.ards/` folder |
| 2 | designer / PM | `/ards-design` and the change, e.g. "replace the checkboxes above the agents list with a Filters button that opens a drawer" | Claude makes the change with sample data, shows it in the running app and writes the contract. On your "yes" it saves the change. Repeat for the next change |
| 3 | designer / PM | `/ards-record` (optional) | Claude records a video of the change (the first time it may ask to install `agent-browser`) |
| 4 | designer / PM | `/ards-pr` or "open the pull request" | Claude checks all your changes together and opens **one** pull request |
| 5 | developer | wires the real data, then `/ards-code-review` | Claude checks every replacement and walks every scenario on the real app. Verdict: PASS or FAIL for each change |

You do not need to type the commands exactly: "connect ARDS", "open the PR", "check it against the contract" work too.

## Words used here

| Word | Meaning |
| --- | --- |
| **Flow** | Everything one change touches, from the first click to the result: a button opens a drawer, a choice in the drawer changes the filter, the filter changes the list |
| **Contract** | The file `.ards/contracts/<id>.md`: one per flow. It says what was replaced and lists the scenarios |
| **Scenario** | One row of the contract: what a person does, and what they must see |
| **Sample data** | Made-up but realistic data that stands in for the backend until the developer connects the real one. It lives in a file named `<Name>.sample.<ext>` next to the component |
| **Batch** | All the changes you make before you say "open the pull request". One branch, one commit per change, one pull request |

## The contract

A short example:

```markdown
# Agents filters contract · v1

A user narrows the agents list by status. In v1, the status checkboxes moved into a drawer (S02–S04).

## Scope
- `src/screens/AgentsScreen.tsx`
- `src/components/AgentFiltersDrawer.tsx`
- `src/components/AgentFiltersDrawer.sample.ts`

## Replaced
| Where | Before | Now |
| --- | --- | --- |
| `src/screens/AgentsScreen.tsx` | Three status checkboxes above the list | A "Filters" button that opens a drawer with the same three statuses |

## Integration
Replace `AgentFiltersDrawer.sample.ts` with the statuses from `GET /api/agents/statuses`. …

## Acceptance scenarios
| ID | Action or condition | Expected observation |
| --- | --- | --- |
| S01 | Open Agents. | The list shows all agents. A "Filters" button is above it. |
| S02 | Click "Filters". | A drawer opens with three statuses, none selected. |
| S03 | Select "Active" and close the drawer. | The list shows only active agents. The button reads "Filters · 1". |

## Verification
Run the scenarios on the wired screen. …
```

| Section | What it holds |
| --- | --- |
| Title and first paragraph | The flow's name, the version `· vN`, and what this version changed |
| `Scope` | The files the flow runs through |
| `Replaced` | Where, what was there before, what is there now |
| `Integration` | What the developer must connect: calls, errors, which sample data to replace |
| `Acceptance scenarios` | The steps of the flow in order: action, and what is seen |
| `Verification` | How to run the scenarios, and how to test slow and failed responses |

If you change a flow that already has a contract, that contract gets the next version (`v2`); a second contract is not written. Full rules: [contract.md](skills/ards-design/references/contract.md). A full example: [example-contract.md](skills/ards-design/references/example-contract.md).

## Several changes, one pull request

You rarely change one thing. Everything you make until you say "open the pull request" is one batch:

- **One branch**, `design/<name>`. Claude asks for the name once.
- **One commit per change**: its code, sample data, contract and video together. Saved on your computer when you approve the change; nothing is sent anywhere yet.
- **One pull request**, opened by `/ards-pr`. Its description lists every change, what was replaced, and what the developer must connect.
- **After the pull request** the app on your computer still shows all your changes. Your next change starts a new batch on top of the old one; its pull request will hold only the new changes.
- **If one change fails the review**, `/ards-pr` can move it to its own pull request, so the rest can be merged.

Claude does all of this with plain `git` and `gh`. Details: [batch.md](skills/ards-design/references/batch.md).

## Rules ARDS keeps

1. **The project is what it is.** The change is made with the components and styles the project already has.
2. **No new dependencies.** A design change never adds a package or library. The review fails if it does.
3. **Interface, not business logic.** The designer's change covers what is seen and clicked: layout, text, open and closed states, navigation entries. Loading and saving data, permissions and API calls are the developer's; everything they must connect is listed in `Integration`.
4. **Sample data must go before the merge.** The review does not pass while any file still uses a sample file.
5. **Contracts belong to designers.** Only people listed in `designers` in `.ards/config.json` change them. If a contract is wrong, it goes back to the designer; it is never edited to make a review pass.
6. **A person decides.** Claude asks before every commit, push and pull request. The review's verdict is a recommendation; merging stays with a person.

## What appears in your project

```
.ards/
  config.json            how the app is started, the base branch, the designers list
  local.json             your role on this computer (not committed)
  contracts/<id>.md      one contract per flow
  recordings/<id>.mp4    video of a flow; committed with its change
  reports/, tmp/         working files (not committed)
```

Nothing else.

## What Claude needs on your computer

| What | For |
| --- | --- |
| `git` | everything |
| `gh`, signed in to GitHub | opening pull requests |
| a browser tool in the session (the built-in browser of the Claude desktop app is enough) | opening the running app and walking the scenarios |
| `agent-browser` and `ffmpeg` | only `/ards-record`: recording the video |

If `agent-browser` is missing, `/ards-record` offers to install it (`npm install -g agent-browser`) and does so on your yes. It goes onto your computer, not into the project. Without a browser tool, scenarios are reported as SKIPPED and a review cannot pass.

## Limits

- All checks are done by Claude following the skills, not by a script. The result is written to `.ards/reports/review.md`.
- Looks are not compared pixel by pixel: the review checks what was replaced and how the flow behaves.
- The role is stored in a local file, so it protects contracts from accidental edits only. The real protection is the review's check of commit authors and, if you want it, `CODEOWNERS`.
