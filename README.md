# ARDS — Agentic Ready Design System

ARDS is a Claude Code plugin for designers and PMs. You describe a change to the interface in your own words, Claude makes it in the project's code, and writes a **contract**: what was replaced and how it must work. A developer then connects the real data, and Claude checks their work against the contract.

**ARDS is only a set of skills.** No scripts, no packages, no demo app, no setup step. It adds **no file of its own to your repository** and works with any project: any framework, any component library.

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
| 1 | designer / PM | `/ards-design` and the change, e.g. "replace the checkboxes above the agents list with a Filters button that opens a drawer" | Claude finds how the app is started (asks only if it cannot tell), makes the change with sample data, checks it did not break other screens, shows it in the running app and writes the contract. On your "yes" it saves the change. Repeat for the next change |
| 2 | designer / PM | `/ards-record` (optional) | Claude records a video of the change and saves it outside the project, in a folder you name once (the first time it may ask to install `agent-browser`) |
| 3 | designer / PM | `/ards-pr` or "open the pull request" | Claude checks all your changes together and opens **one** pull request: the code in its commits, the contracts and video links in its description |
| 4 | developer | wires the real data, then `/ards-code-review` | Claude checks every replacement, walks every scenario on the real app and checks that nothing broke elsewhere. Verdict: PASS or FAIL for each change |

There is nothing to set up first. You do not need to type the commands exactly: "open the PR", "check it against the contract" work too.

## Words used here

| Word | Meaning |
| --- | --- |
| **Flow** | Everything one change touches, from the first click to the result: a button opens a drawer, a choice in the drawer changes the filter, the filter changes the list |
| **Contract** | One per flow: what was replaced, what else the change touches, and the scenarios. It stays on your computer while you work and goes into the pull request description when the pull request opens; it is never a file in the repository |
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

## Affected
| Where | Screen | Must |
| --- | --- | --- |
| `src/components/Button.tsx` → `src/screens/SettingsScreen.tsx` | Settings | Look and work exactly as before |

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
| `Affected` | Places outside the flow that use a file the change touched, and what must stay the same there |
| `Integration` | What the developer must connect: calls, errors, which sample data to replace |
| `Acceptance scenarios` | The steps of the flow in order: action, and what is seen |
| `Verification` | How to run the scenarios, and how to test slow and failed responses |

If you change a flow that already has a contract, that contract gets the next version (`v2`); a second contract is not written. Full rules: [contract.md](skills/ards-design/references/contract.md). A full example: [example-contract.md](skills/ards-design/references/example-contract.md).

## Several changes, one pull request

You rarely change one thing. Everything you make until you say "open the pull request" is one batch:

- **One branch**, `design/<name>`. Claude asks for the name once.
- **One commit per change**: its code and sample data; the commit message names its contract. Saved on your computer when you approve the change; nothing is sent anywhere yet.
- **One pull request**, opened by `/ards-pr`. Its description lists every change, what was replaced, what was checked on other screens, what the developer must connect, links to the videos, and every contract in full.
- **After the pull request** the app on your computer still shows all your changes. Your next change starts a new batch on top of the old one; its pull request will hold only the new changes.
- **If one change fails the review**, `/ards-pr` can move it to its own pull request, so the rest can be merged.

Claude does all of this with plain `git` and `gh`. Details: [batch.md](skills/ards-design/references/batch.md).

## Did the change break something elsewhere?

Changing the log-out button by editing the project's shared `Button` would change every button in the app. ARDS guards against it:

1. **Before the change**, Claude finds every place that uses each file it is about to change. If a file is shared, it asks: "`Button` is used in 23 places on 9 screens — change it only here, or everywhere?" By default only here: the shared component keeps its current behaviour.
2. **The contract lists those places** in `## Affected`, with what must stay the same.
3. **Before and after**: Claude opens each affected screen on the base branch and on yours, and compares them. An unexpected difference fails.
4. **Old contracts are a test suite**: contracts from earlier pull requests whose files the change touches are walked again.
5. **The project's own tests**, Storybook or visual tests run too, if the project has them.

`/ards-design` does this before saving a change, `/ards-pr` for the whole batch, and `/ards-code-review` again on the wired app. Details: [impact.md](skills/ards-design/references/impact.md).

## Rules ARDS keeps

1. **The project is what it is.** The change is made with the components and styles the project already has.
2. **No new dependencies.** A design change never adds a package or library. The review fails if it does.
3. **Interface, not business logic.** The designer's change covers what is seen and clicked: layout, text, open and closed states, navigation entries. Loading and saving data, permissions and API calls are the developer's; everything they must connect is listed in `Integration`.
4. **Sample data must go before the merge.** The review does not pass while any file still uses a sample file.
5. **Contracts belong to designers.** Only the designer who opened the pull request edits the contracts in its description; the review checks the edit history. If a contract is wrong, it goes back to the designer; it is never edited to make a review pass.
6. **A person decides.** Claude asks before every commit, push and pull request. The review's verdict is a recommendation; merging stays with a person.
7. **Nothing of ARDS in the repository.** The pull request holds only the project's code. A file under `.ards/`, a contract, video or report in a commit fails the check.

## What appears in your project

Nothing but the code of your changes. Everything else stays on your computer, inside the project's `.git` folder, which is never pushed:

```
.git/ards/
  <batch>/contracts/<id>.md     contracts of a batch while you work
  <batch>/recordings/<id>.mp4   videos (a copy goes to the folder you name)
  library/                      contracts read from earlier pull requests
  reports/, tmp/                review report, pull request text, screenshots
```

Settings (how the app starts, its address, the base branch, the video folder) are kept in the project's local git config (`git config ards.devUrl` and so on). To change one, just tell Claude.

If the project was connected with an older ARDS and has an `.ards/` folder in the repository, Claude offers once to move it out and remove it in its own commit.

## What Claude needs on your computer

| What | For |
| --- | --- |
| `git` | everything |
| `gh`, signed in to GitHub | opening pull requests |
| a browser tool in the session (the built-in browser of the Claude desktop app is enough) | opening the running app and walking the scenarios |
| `agent-browser` and `ffmpeg` | only `/ards-record`: recording the video |
| a folder synced to your company's approved storage (optional) | only `/ards-record`: where videos go so the pull request can link them |

If `agent-browser` is missing, `/ards-record` offers to install it (`npm install -g agent-browser`) and does so on your yes. It goes onto your computer, not into the project. Without a browser tool, scenarios are reported as SKIPPED and a review cannot pass.

## Limits

- All checks are done by Claude following the skills, not by a script. The review's report is written to `.git/ards/reports/review.md` on the developer's computer.
- A contract lives in the pull request description, so anyone with write access could edit it; the review catches it from the edit history. Contracts not yet in a pull request exist only on the designer's computer: deleting the project folder loses them.
- The before-and-after check compares screenshots by eye, not pixel by pixel, and covers the screens the impact map finds.
