# ARDS — Agentic Ready Design System

ARDS is a Claude Code plugin for designers and PMs. You describe a change to the interface in your own words, Claude makes it in the project's code, and writes a **contract**: what was replaced and how it must work. The code and its tests follow the project's own rules, so the project's review can pass a pull request that only changes the interface; where real data is needed, a developer connects it in the same pull request.

**ARDS is only a set of skills.** No scripts, no packages, no demo app, no setup step. It adds **no file of its own to your repository** and works with any project: any framework, any component library.

**PM guide, step by step:** [ARDS for PMs](https://claude.ai/artifact/XRoKdQLFBHPuhJnPayrh32): one-time setup, the one line to start, the whole path, what you get, example requests, rules. It is shared inside Newo only.

## For a PM: three steps

1. **Install ARDS once** (any way below), and sign in to GitHub once: in the Terminal, `gh auth login`.
2. In the Claude desktop app, type the link to the project and what to change:
   ```
   /ards-design https://github.com/newo-ai/white-label-frontend replace the log-out button with a menu item
   ```
   Claude downloads the project (or opens the copy you already have), brings it up to date with production, installs what it needs, starts the app and makes the change. The first time it proposes a folder for your projects (`~/Downloads/ARDS`) and creates it on your OK.
3. When you are done: "open the pull request". Claude follows the project's rules for pull requests, finds your Jira task or drafts one for you to approve, puts every contract into it and attaches your videos and screenshots. Then it opens a clean pull request for developers: what was done, what to wire, the same contracts, the link to the task. Only text.

Just want to look at the app? `/ards-open <link>`. Lost? Ask "where am I?".

### How it can work: examples

- **One change.** `/ards-design <link> replace the checkboxes above the agents list with a Filters button that opens a drawer` → look at it in the built-in browser → "yes" → "open the pull request". Result: a Jira task with the contract, a pull request with the task key in its title.
- **Several changes, one pull request.** "add a Billing menu item" → "yes" → "change the accent colour" → "yes" → "open the pull request". Two contracts, two commits, one task, one pull request.
- **With a video.** After "yes", `/ards-record`. The video is attached to the Jira task; the pull request links to it.
- **Your task already exists.** "open the pull request, task PCP-1234". The contracts go into that task as one comment.
- **A developer's turn.** No ARDS command: the pull request goes to the project's own review at once. An interface-only change should pass it; where sample data or logic is left, the developer wires it in the same pull request and the review runs again.

You need access to the project on GitHub. ARDS works with GitHub only, in the Claude desktop app.

## Install

Pick one.

**A. From your organisation (simplest).** If your admin added ARDS to the organisation's plugins: in Claude, open the plugins list, find ARDS and turn it on. Restart Claude Code once, so it loads the new commands. Updates come by themselves.

**B. Plugin from the marketplace.** `skriv/ARDS` is public, so no GitHub sign-in is needed to install. In the Terminal:

```
claude plugin marketplace add skriv/ARDS
claude plugin install ards@ards
```

Then restart Claude. Inside a Claude Code session in the terminal the same works as `/plugin marketplace add skriv/ARDS` and `/plugin install ards@ards`; `/plugin` is not a shell command.

To update: `claude plugin marketplace update ards`, then `claude plugin update ards@ards`, and restart.

**C. Skills, by hand.** Download ARDS as a ZIP from GitHub, unpack it, and copy all four folders from `skills/` (`ards-design`, `ards-open`, `ards-pr`, `ards-record`) into `~/.claude/skills/`, together — they refer to each other. Restart Claude Code. To update: download again and replace the folders.

With B and C, ARDS tells you once a day when a newer version is out.

**Command names.** As a plugin the commands are `/ards:ards-design`, `/ards:ards-pr`…; as copied skills they are `/ards-design`, `/ards-pr`…. Plain words work with both: "make a design change…", "open the pull request".

To try a local copy without installing: `claude --plugin-dir /path/to/ARDS`.

## Quick start

| Step | Who | Type | What happens |
| --- | --- | --- | --- |
| 1 | designer / PM | `/ards-design <link>` and the change, e.g. "replace the checkboxes above the agents list with a Filters button that opens a drawer" | Claude opens the project, makes the change by the project's code rules (with sample data where real data is needed), writes tests when the change alters behaviour, runs the project's checks, checks it did not break other screens, shows it in the running app and writes the contract. On your "yes" it saves the change. Repeat for the next change |
| 2 | designer / PM | `/ards-record` (optional) | Claude records a video of the change; it goes to the Jira task as an attachment, never into the pull request (the first time it may ask to install `agent-browser`) |
| 3 | designer / PM | `/ards-pr` or "open the pull request" | Claude checks all your changes together, follows the project's pull request rules (Jira task included) and opens **one** pull request: the code in its commits, and only text in its description — the contracts, the link to the Jira task and links to the videos and screenshots attached there |
| 4 | developer | nothing for an interface-only change; otherwise wires the real data in the same pull request | The project's own review runs as soon as the pull request opens and again after each push. ARDS has no review of its own |

There is nothing to set up first. You do not need to type the commands exactly.

## Opening a project

- **Where projects live:** one folder, proposed and created the first time (`~/Downloads/ARDS` unless you name another), as `<folder>/<owner>/<repo>`.
- **Already downloaded:** Claude reuses it and never overwrites your unsaved work.
- **Production moves on:** every time you start, Claude pulls in the latest production changes. With an open pull request it asks first. If production changed the same place you did, Claude explains it in plain words and shows how to combine them.
- **Dependencies:** installed exactly as the project locks them, without asking; nothing is added.
- **No secrets needed:** if the app needs a `.env` file or a backend, Claude starts it the way the project's own end-to-end tests do — test settings and a simulated backend with sample data — and opens it right in Claude's built-in browser, next to the chat, already signed in — no second window. If the project has no such setup, it uses the project's Storybook. Only when neither exists does it tell you to ask a developer for the `.env` file. It never asks for secrets in the chat.
- **Several PMs:** everyone works independently, each with their own pull requests. Each new batch starts from fresh production, so changes still waiting in your open pull requests are not in the app until they are merged.

## The project's pull request rules

Projects have their own rules: a Jira key in the title, a link to the task in the description, a template, hooks that run tests. ARDS does not bring any rules of its own: `/ards-pr` reads the project's and follows them. Every batch also gets one Jira task: `/ards-pr` asks whether you have one; if not, it drafts the task from your changes and creates it only on your yes (through the Atlassian connector in Claude). The task carries every contract in full; when a contract changes, the task is updated too. Hooks are never skipped. Videos and screenshots are attached to the Jira task, never uploaded into the pull request; the description links to them.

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

- **One branch**, `design/<name>`, started from fresh production. Claude asks for the name once.
- **One commit per change**: its code and sample data; the commit message names its contract. Saved on your computer when you approve the change; nothing is sent anywhere yet.
- **One pull request**, opened by `/ards-pr`. Its description lists every change, what was replaced, what was checked on other screens, what the developer must connect, links to the Jira task and to the videos and screenshots attached there, and every contract in full.
- **After the pull request** your next change starts a new batch from production; its pull request holds only the new changes.
- **If the review holds up one change**, `/ards-pr` can move it to its own pull request, so the rest can be merged.

Claude does all of this with plain `git` and `gh`. Details: [batch.md](skills/ards-design/references/batch.md).

## Did the change break something elsewhere?

Changing the log-out button by editing the project's shared `Button` would change every button in the app. ARDS guards against it:

1. **Before the change**, Claude finds every place that uses each file it is about to change. If a file is shared, it asks: "`Button` is used in 23 places on 9 screens — change it only here, or everywhere?" By default only here: the shared component keeps its current behaviour.
2. **The contract lists those places** in `## Affected`, with what must stay the same.
3. **Before and after**: Claude opens each affected screen on the base branch and on yours, and compares them. An unexpected difference fails.
4. **Old contracts are a test suite**: contracts from earlier pull requests whose files the change touches are walked again.
5. **The project's own tests**, Storybook or visual tests run too, if the project has them.

`/ards-design` does this before saving a change, and `/ards-pr` for the whole batch. Details: [impact.md](skills/ards-design/references/impact.md).

## Rules ARDS keeps

1. **The project is what it is.** The change is made with the components and styles the project already has, by the project's own code rules (its `CLAUDE.md`, `AGENTS.md` and the rule files they point to).
2. **No new dependencies.** A design change never adds a package or library.
3. **Interface, not business logic.** The designer's change covers what is seen and clicked: layout, text, open and closed states, navigation entries. Loading and saving data, permissions and API calls are the developer's; everything they must connect is listed in `Integration`.
4. **A change in behaviour comes with tests.** When the change alters how the interface behaves (a menu, keyboard use, what is disabled or shown), Claude writes the tests in the project's style and updates existing tests the change touches. Tests that need real data or the backend are listed for the developer.
5. **Sample data must go before the merge.** The developer replaces every sample file when wiring; the project's review will not pass while one is still used.
6. **Contracts belong to designers.** Only the designer who opened the pull request edits the contracts in its description. If a contract is wrong, it goes back to the designer.
7. **A person decides.** Claude asks before every commit, push and pull request; merging stays with a person.
8. **Nothing of ARDS in the repository, nothing but text in the pull request.** The pull request holds only the project's code and a text description; videos and screenshots are attachments of the Jira task, linked from the description. When ARDS writes the description again, it keeps every block another tool put there (an automated review's verdict, for example).

## What appears in your project

Nothing but the code of your changes and their tests. Everything else stays on your computer, inside the project's `.git` folder, which is never pushed:

```
.git/ards/
  <batch>/contracts/<id>.md     contracts of a batch while you work
  <batch>/recordings/           videos and screenshots until they are attached to the Jira task
  library/                      contracts read from earlier pull requests
  reports/, tmp/                pull request text, screenshots
```

Settings (how the app starts, its address, the base branch, the batch's Jira task) are kept in the project's local git config (`git config ards.devUrl` and so on). To change one, just tell Claude.

If the project was connected with an older ARDS and has an `.ards/` folder in the repository, Claude offers once to move it out and remove it in its own commit.

## What Claude needs on your computer

| What | For |
| --- | --- |
| `git` | everything |
| `gh`, signed in to GitHub | downloading projects, opening pull requests |
| the Atlassian connector in Claude | finding or creating the batch's Jira task, putting the contracts in it and attaching videos and screenshots |
| the project's own tools (Node, pnpm…) | installing and starting the app; Claude says what is missing |
| a browser tool in the session (the built-in browser of the Claude desktop app is enough) | opening the running app and walking the scenarios |
| `agent-browser` and `ffmpeg` | only `/ards-record`: recording the video |

If `agent-browser` is missing, `/ards-record` offers to install it (`npm install -g agent-browser`) and does so on your yes. It goes onto your computer, not into the project. Without a browser tool, Claude says plainly that the scenarios were not walked in the app.

## Limits

- ARDS's own checks are done by Claude following the skills, not by a script; the pull request's verdict is the project's own review.
- The project's review is its own: ARDS writes to its rules but cannot promise a pass, especially from an automated reviewer.
- A contract lives in the pull request description, so anyone with write access could edit it. Contracts not yet in a pull request exist only on the designer's computer: deleting the project folder loses them.
- The before-and-after check compares screenshots by eye, not pixel by pixel, and covers the screens the impact map finds.
