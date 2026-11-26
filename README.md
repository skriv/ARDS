# ARDS — Agentic Ready Design System

A Claude Code plugin that connects to an existing React project and lets a designer or PM change the interface with [shadcn/ui](https://ui.shadcn.com) components (MIT, built on Radix primitives) — from a single button to a whole new screen — without touching business logic. Every change gets a **contract**; the developer's work is then reviewed against that contract, scenario by scenario and state by state.

## How it works

1. **A designer or PM** forks the project, runs `/ards-init` and describes the change in their own words — anything from "replace the Save button with a shadcn component" to "add a Filters button that opens a drawer, and the choice in the drawer changes the agents list". `/ards-design` builds the interface on shadcn/ui with static data instead of the backend and writes **one contract for the flow**. The designer can go on with the next change and the next: they collect in one **batch**, and when the designer says so, `/ards-pr` opens **one pull request** for all of them.
2. **The developer** sees the whole flow in the PR and the contract's `Integration` section: which calls to wire and which sample data to replace with real data. They wire the logic.
3. **`/ards-code-review`** walks every scenario of every contract, in order, on the wired screen — each contract as one flow: button → drawer → filter → list. Plus the project-wide checks. The result is PASS or FAIL with reasons, per contract and overall. If one change fails, the designer can move it to its own pull request and the rest merges. A person decides on the merge.
4. **`/ards-update`** compares the project's components with the shadcn registry, shows the differences, updates only the approved ones and walks the affected contracts again.
5. **`/ards-record`** records a video: the contract's whole flow, scenario by scenario.
6. **`/ards-pr`** opens the batch's one pull request, or moves a failed change out of it.

**One contract per flow.** Components affect each other: a new button opens a drawer, the drawer changes a filter, the filter changes a list. So a contract is written not for one element or one state, but for the whole flow the designer or PM built. It is the file `.ards/contracts/<id>.md`, in the format of [feedback-flow.md](feedback-flow.md):
- a title with the version `· vN` and a paragraph on what changed in this version;
- `## Scope` — the files the flow runs through;
- `## Integration` — what the developer wires: calls, errors, replacing the sample data;
- `## Acceptance scenarios` — an "ID | action | what is seen" table, in the order of the flow;
- `## Verification` — how to run the scenarios and where to control slow and failed responses.

If a change extends a flow that already has a contract, that contract is updated (next version) instead of a second one being written — the agent does this on its own and says so. Format and rules: [contract.md](skills/ards-design/references/contract.md).

**Several changes, one pull request.** A designer rarely changes one thing: an icon, then the log-out button, then a filter. Everything made until they say "open the pull request" is one **batch**:

| | |
| --- | --- |
| Branch | one, `design/<batch>`, created by the first `/ards-design` of the batch from `baseBranch` |
| Commits | one per contract: its code, sample data, contract and video together, saved locally when the designer approves the change |
| Pull request | one, opened at the end by `/ards-pr` after checking all the changes together; the description lists every change and every `Integration` section. Then the batch is **closed** and the working copy goes back to `baseBranch` |
| After the pull request | the working copy stays on the batch's branch, so the app keeps showing every change |
| Next change | a new batch **stacked** on the newest open batch (`batch.mjs start <name>`): the app shows everything, the new batch and its pull request hold only the new changes. Contracts already sent in a pull request never ride along |
| Stacked pull request | goes into the parent batch's branch while that is open; merge in order. After the parent is merged, `batch.mjs sync` merges `baseBranch` in and retargets the pull request |
| Same flow again | the contract of that flow gets the next version, in a new commit |
| One change fails review | `/ards-pr` moves it out (`batch.mjs split <id>`): a branch `design/<id>` with its commits, revert commits on the batch branch, the rest merges |

`batch.mjs status` shows the batch at any time: its contracts and commits, files several contracts share, and changed files that belong to no contract.

**What a designer can do.** Anything about the interface. The steps are the same, each flow has one contract, only the number of scenarios grows:

| Request | What gets built | What the scenarios cover |
| --- | --- | --- |
| Replace or restyle an element | the element in place, on shadcn/ui, with its existing wiring | the flow around it: what it triggers, success and failure |
| Update an existing component, e.g. filters | the component with its new states and handlers | every path through the component and how the list and counters react |
| Build a widget: a stats card, a calls list | a shadcn/ui component on sample data | the widget with different data (empty, one, many), its actions and their effect |
| Create a component shadcn/ui doesn't have | first a registry search (`shadcn search`), otherwise a reusable component made of shadcn parts | its behaviour where it is used: keyboard, selection, limits |
| Add menu items or tabs | entries declared like the existing ones, and the destination screen | reaching it by pointer and keyboard, what is selected, going back |
| Build a new screen | the screen, its navigation entry, widgets, sample data | the screen from first open through every action |
| Change the theme | a separate theme folder | every screen still reads and works in the new theme |

For anything bigger than one element, `/ards-design` first explains the plan in plain words — including how the change affects the rest of the screen — and builds after agreement. Before showing the result, it walks the scenarios itself on sample data.

**The boundary is business logic.** The designer builds markup, text, local UI state (an open drawer, a selected filter) and navigation entries. Everything that comes from the backend is shown with sample data from a `<Name>.sample.ts` file next to the component and passed in through props. API calls, saving, permissions and route guards are wired by the developer — all of it is listed in `Integration`. The review will not allow a merge while any file still imports sample data.

**What goes into the pull request.** For every change of the batch: the changed code with static data (components, screens, navigation entries, sample data files), its contract, and the video `.ards/recordings/<id>.mp4` if one was recorded.

**Design system only.** Every control, field, overlay and navigation element comes from the shadcn/ui components in `src/components/ui/`; the `design-system-only` check runs over all source files on every review. Headings and text are plain `h1`–`h6` and `p`, but only with semantic tokens (`text-muted-foreground`). A tag inside a component with `asChild` (`<Button asChild><a …>`) is allowed. The exact wording of the rule is built from the lists in `scripts/lib/ds-only.mjs` and written into the rules block of the project's `CLAUDE.md`. When `/ards-design` touches a screen, it converts the whole screen; files of an existing project that are not converted yet are listed under `legacy` and only warn.

By default the standard shadcn theme is used — the tokens `shadcn init` wrote (`"theme": "shadcn-default"` in `.ards/config.json`); another theme is switched on only when explicitly requested.

## shadcn/ui in the project

shadcn/ui is not a package of ready-made components: the CLI copies each component's source into the project, and from then on it belongs to the project. `/ards-init` sets up everything the agent needs with one command, `scripts/shadcn-kit.mjs setup`:

| Where | What |
| --- | --- |
| `components.json`, `src/lib/utils.ts` | the shadcn config (`shadcn init -b radix -p nova`): style, Radix base, aliases, icon library |
| `src/components/ui/` | the components; added only with `shadcn add <name>` |
| main CSS | `@import "shadcn/tailwind.css"`, theme tokens (`:root` and `.dark`, OKLCH) |
| `.claude/skills/shadcn/`, `skills-lock.json` | the official shadcn agent skill (`skills add shadcn/ui`): composition, form and styling rules |
| `.mcp.json` | the `shadcn` MCP server (`shadcn mcp init --client claude`): search and install from registries |
| `.ards/theme.base.json` | the standard theme tokens as init wrote them; the review compares the main CSS with them |
| `DESIGN.md`, a block in `CLAUDE.md` | the visual guide with a token table, and the project rules |

Before working, the agent checks `shadcn info --json` (base, icons, installed components), reads docs with `shadcn docs <component>`, and searches with `shadcn search @shadcn -q "…"` or the MCP server. Third-party registries only with the user's consent.

**Updates.** At session start a hook compares the project's components with the registry once a day (`shadcn add --diff`, changes nothing) and checks for a new CLI version — and only reports. The update itself is `/ards-update` (`scripts/shadcn-update.mjs apply <component …> [--cli]`): it overwrites only the approved components, refreshes the skill and the rules, and writes the report `.ards/reports/shadcn-update.md` — which components changed, where they are used and which contracts to re-check. Contracts are not touched: the review checks them again.

**A company design system replaces the local theme.** When `.ards/config.json` has `designSystem` (Newo: "Newo Product Design System", repository `alexkrivov-newo/product-design-system`, shadcn registry `@newo`), the theme and every component come from that repository, pinned to a release tag in `components.json`; the registry needs a read-only token in `NEWO_DS_TOKEN`. Nothing of the look is changed in the project: a style change is a pull request to the design system's `src/theme.css`, and `scripts/shadcn-update.mjs apply --ds <tag>` brings a new release (`/ards-update`). `theme.mjs connect` refuses in such a project. The demo is connected this way.

**A custom theme is connected separately.** It lives in its own folder, `src/themes/<name>/index.css`, and overrides the tokens under `html:root` (light) and `html.dark` (dark); it is switched on with one command, `scripts/theme.mjs connect <name> [--from <folder>]`, and `theme.mjs disconnect` goes back to the standard theme. The standard tokens in the main CSS are never edited — the review checks this. Dark mode is the `dark` class on `<html>`.

## Project requirements

| What | Version | Why |
| --- | --- | --- |
| React | 19+ | the version ARDS is tested on; shadcn/ui supports it ([Vite installation](https://ui.shadcn.com/docs/installation/vite)) |
| Tailwind CSS | v4 | same source; `components.json` with an empty `tailwind.config` |
| `@/*` alias | in `tsconfig` and the bundler config | needed by the shadcn CLI; `/ards-init` tells you if it is missing |
| Node.js | 22+ | the ARDS scripts are written and tested on this version |
| `agent-browser` | 0.44 tested | walking scenarios and recording video; uses the installed Chrome |
| `ffmpeg` | any with libx264 | only for `/ards-record` |

Tested on Vite; for other bundlers `/ards-init` follows the [shadcn installation guides](https://ui.shadcn.com/docs/installation).

## Installation

```bash
claude --plugin-dir /path/to/ARDS
```

Then, in the project: `/ards-init`.

## What appears in the project

```
.ards/
  config.json            port, base branch, theme paths, designers list
  local.json             the role on this machine (not committed)
  contracts/<id>.md      the PR's contract: the whole flow as scenarios
  recordings/<id>.mp4    video of the flow; committed with the PR
  theme.base.json        the standard theme tokens
  reports/, tmp/         (not committed)
components.json          shadcn/ui config
src/components/ui/       shadcn/ui components (source in the project)
.claude/skills/shadcn/   the shadcn agent skill
.mcp.json                the shadcn MCP server
DESIGN.md                visual guide and token table, updated with the theme
```

## Scripts (run from the project root)

| Script | What it does |
| --- | --- |
| `scripts/init-project.mjs [--write --role designer\|developer]` | diagnoses the stack and creates `.ards/` |
| `scripts/validate-contract.mjs [id]` | contract format: versioned title, sections, scenario table, Scope files |
| `scripts/static-check.mjs [--phase design\|review]` | project-wide checks: shadcn/ui only, components not restyled outside the theme, standard tokens untouched, sample data, contract authors |
| `scripts/review.mjs [id] [--all]` | the contracts and the project checks; the report `.ards/reports/review.md` with a verdict per contract and the table of scenarios that `/ards-code-review` walks in the browser. By default, the contracts changed on the branch |
| `scripts/batch.mjs status` / `start <name>` / `pr-body` / `split <id> [--apply]` / `finish` / `sync [--apply]` | the design batch on this branch: contracts, commits, shared files, files outside every contract, whether it already went out, contracts waiting in other open pull requests; a new batch stacked on the open ones; the pull request title, description and base; moving one change to its own branch; closing a batch after its pull request; catching up after a parent is merged |
| `scripts/shadcn-kit.mjs setup` / `status` | shadcn/ui in the project: init (Radix), skill, MCP, base theme, `DESIGN.md`, rules |
| `scripts/shadcn-update.mjs check [--diff]` / `apply <component …> [--all] [--cli]` | compares components with the registry, updates the approved ones, lists the affected contracts |
| `scripts/theme.mjs status` / `connect` / `disconnect` | connects a custom theme |

## Demo

`demo/` — Vite + React 19 + Tailwind v4. The app is a single dashboard screen built from the shadcn/ui `sidebar-07` block, with the `login-01` form in the content area. It is all shadcn/ui on Radix, style `radix-vega`, Phosphor icons, standard neutral theme (preset broG colours), pointer cursor on buttons. The shadcn skill and MCP server are connected. This is the base version: there are no contracts yet; the first design change made with `/ards-design` adds one.

The branches `design/save-button`, `dev/save-button-logic` and `design/accent-violet` are the history of the first pass through the process, still with the earlier per-element contracts.

Try it: `cd demo && pnpm install && node ../scripts/review.mjs --all`, then `/ards-code-review` to walk the scenarios.

## Limitations of this version

- The scenarios are walked by the agent in `/ards-code-review`, not by a script: the contract format and the project rules are checked automatically, and the agent records the result of each scenario in the report. Small things like "the button variant wasn't changed" are not checked separately — the scenario walk catches them if they change what is visible.
- Appearance is not compared: every element comes from shadcn/ui, so the review checks code and behaviour, not pixels.
- The role is stored in a local file, so the hook protects contracts from accidental edits, not deliberate ones. The real boundary is the review's check of commit authors against `designers` and, optionally, `CODEOWNERS`.
- The review's verdict is a recommendation. Merging and posting comments on the PR stay with a person.
