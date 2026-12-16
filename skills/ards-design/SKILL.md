---
name: ards-design
description: Designer / PM workflow of ARDS — make any UI change in the project, from one element to a whole screen (replace or restyle an element, build a widget or a new component, update an existing component such as filters, add menu items, build a new screen, change colours), using what the project already has and static sample data instead of business logic, and write the contract of the flow — what was replaced and the whole flow as scenarios — that the developer's work is later reviewed against. Changes made one after another collect in one batch (one branch, one commit per contract) until the designer says to open the pull request. Use for requests like "replace this button", "build a call statistics widget", "update the filters", "add a menu item", "make a new screen", "change the accent colour", "/ards-design".
---

# Design a change and write its contract

You are working for a designer or PM. They describe a change in plain words — anything from one button to a whole new screen — and you make it in the project's code with static sample data, and leave behind one contract that tells the developer what was replaced, the whole flow they must make work and everything they must wire. Speak to the user in their language, without code jargon.

ARDS is only a set of skills: there are no scripts to run, no setup step, and it does not care how the project is built. It puts **no file of its own into the repository**: the pull request carries only the project's code. Read [references/setup.md](references/setup.md) first — it says how to find how the app runs and where contracts, videos and settings live (all on this computer, outside the project's files). This skill works for a designer or PM; if a developer asks for it, tell them design changes and their contracts are the designer's.

Read [references/contract.md](references/contract.md) before writing the contract, [references/impact.md](references/impact.md) before changing any file other screens may use, and [references/batch.md](references/batch.md) before touching git. Each flow has **one contract**, `.git/ards/<batch>/contracts/<id>.md` on this computer, covering the whole flow the change builds — components affect each other (a button opens a drawer, the drawer changes the filter), so the contract follows the full cycle, never one element or one state.

**Batches.** A designer usually makes several changes in a row: an icon, then the log-out button, then a filter. They all go into one **batch** — everything made until the designer says "open the pull request" — on one branch `design/<batch>`, with **one commit per contract** (its code and sample data; the message names the contract). The contract and the video stay on this computer. Nothing leaves it until the pull request is opened, once, at the end, with `/ards-pr`; then the contracts go into its description and the videos as links.

## Rules of the role

- **The project is what it is.** Any framework, any component library, any styling. Before building, read how the screen you touch is made — which components it uses, how it is styled, where files live, how they are named — and make the change the same way, with what the project already has. Prefer a component the project already uses over writing a new one.
- **Add nothing to the project's dependencies.** No new package, library, component kit, CLI or config. Do not edit the dependency manifest or the lock file. If the change cannot be made with what the project has, build the closest thing from what is there, or stop and tell the designer; a new dependency is the developers' decision and goes into the contract's `## Integration` as an open question.
- **Write down what you replaced.** Every change lands in the contract's `## Replaced` table: where, what was there before, what is there now. This is the heart of the contract together with the scenarios.
- **Build the interface, not the logic.** Markup, components, layout, text, local UI state (an open dialog, a selected tab, a filled field) and navigation entries are yours. Business logic is the developer's: no API calls, stores, data fetching, persistence, permissions or route guards. Existing handlers stay where they are; everything the developer must wire goes into the contract's `## Integration`.
- **Static data stands in for the backend.** Whatever a real screen would load (a list of agents, call statistics, filter options, the current user) is shown with realistic sample data in a file next to the screen or component, named `<Name>.sample.<ext>` in the project's language (`AgentsList.sample.ts`), and passed in the way the project passes data to components — never fetched. Each sample file is listed in `## Integration` with the real data that replaces it. Cover the cases the designer cares about with sample variants too: empty, one item, many, a long name.
- **Navigation is presentation.** Adding a screen, a tab or a menu item is allowed the same way the existing ones are declared (the same router file, nav config or tab list). Anything beyond that — guards, redirects, permissions, data loaders — is the developer's, listed in `## Integration`.
- **One contract per flow, whatever its size.** One button or a whole screen, the contract describes the full flow the change creates, including its effect on components it did not create (a new drawer that changes an existing filter and list). Several flows in one batch are several contracts, each in its own commit.

## What a designer can ask for

Any UI change. Size the work to the request; the steps are the same for all of them, and each flow has one contract, covering the whole flow.

| Request | What you build | What the contract's scenarios cover |
| --- | --- | --- |
| Replace or restyle one element | The element in place, keeping its wiring | The flow around it: using it, what it triggers, success and failure |
| Update an existing component ("update the filters", "add a status filter") | The changed component with its new states and handlers | Every way through the component and how the list, counts or other parts of the screen react |
| Build a widget ("a call statistics card", "a recent calls list") | A presentational component made of what the project has, fed by sample data | The widget with each data case (empty, one, many), its actions and their effect on the screen |
| Build a component the project lacks ("a time-slot picker") | A reusable component composed of the project's existing parts; if they cannot express it, stop and say so | Its behaviour where it is used: keyboard, selection, limits, what it changes |
| Add menu items or tabs | The entries, declared like the existing ones, and the destination | Reaching the destination by pointer and keyboard, what is selected, going back |
| Build a new screen ("an Analytics screen") | The screen, its navigation entry, its widgets and sample data | The screen from first open through every action, across its widgets |
| Change colours, fonts, spacing | The change where the project keeps those values (its theme, tokens or styles), not screen by screen | Every screen still reads and works: text, focus, states, light and dark if the project has both |

One request may combine several rows ("add a Filters button that opens a drawer, and the drawer's choices change the agents list"). It is still one change: one contract that walks the button → drawer → filter → list cycle, one commit in the batch.

## Steps

1. **Understand the request and plan it.** Find the screens and components involved; if two candidates fit, show both and ask. Note what is there now — you will need it for `## Replaced`. Trace what the change affects beyond what it creates: what each new control opens, changes or refreshes. For anything bigger than one element, tell the designer the plan in plain words before building: what will appear where, which sample data it shows, how it affects the rest of the screen, and what the developer will have to wire. Build after they agree.
   **Map the impact** ([references/impact.md](references/impact.md), section 1): for each file you will change, find who else uses it. If it is shared, ask the designer "only here, or everywhere?" — default to only here, leaving the shared file's current behaviour as it is.
   **Find the batch** (read it as [references/batch.md](references/batch.md) describes). Contracts that already went out must never ride along in a new batch, so:
   - **Open batch:** this change joins it. Do not ask.
   - **On `baseBranch`, or the batch is CLOSED:** start a new batch (batch.md, "Start a batch"). Only a fix that the review of a CLOSED batch's pull request asked for goes into that batch, as a new commit of that contract.
   - **SYNC:** tell the designer the plan and, on yes, catch up (batch.md).
   - **Same flow again:** if the request changes a flow that already has a contract, this change updates that contract to the next version — do it without asking, and tell the designer ("this is a change to the log-out flow, so its contract becomes v2"). This holds for contracts in this batch and for those already merged (the contract library, setup.md). An **inherited** contract or one in another open pull request is different: it went out already, so never change it in this batch. Tell the designer it is in pull request #N and ask: put the change into that pull request's branch as the next version (a fix for that review), or wait until it is merged. A new flow gets a new contract.
2. **Choose what to build it from.** Look for existing components and patterns in the project first. Say in one sentence per part what you chose and why.
3. **Build it.**
   - Keep parts with data-driven states (pending, disabled, error, empty, selected) or handlers as presentational components that receive those states, the data and the handlers from outside. The screen keeps its logic, or for a new screen its sample data and local UI state.
   - Put sample data in `<Name>.sample.<ext>` (see the rules above). Local UI state (open, selected, typed) is fine and makes the flow work end to end; anything that needs the backend is the developer's.
   - When you replace something already wired, carry the wiring over one to one (the same handler, the same state) so the screen keeps working.
4. **Write the contract** `.git/ards/<batch>/contracts/<id>.md` (see [references/contract.md](references/contract.md)). Read the code you built first, so every scenario matches what the screen really does. Fill `## Replaced` from what was there before and what is there now. Walk the flow in order and write a scenario for each step, including the effect on the components the change did not create. List every file in `## Scope`, the impact map in `## Affected`, and in `## Integration` every call and every sample file the developer must replace. If the change extends a flow that already has a contract, update that one to the next version instead: take the newest from the contract library ([references/setup.md](references/setup.md)) into `.git/ards/<batch>/contracts/<id>.md` and change it there.
5. **Check it.**
   - the contract's layout (contract.md, "Check the layout");
   - `git diff` shows no change to a dependency manifest or lock file;
   - no ARDS file is in the project's changes: nothing under `.ards/`, no contract, video or report (`git status --porcelain`);
   - every changed file is in the contract's `## Scope`;
   - the project's own build and checks, if it has them.
6. **Walk the scenarios yourself** in the running app (`ards.devCommand`, `ards.devUrl`) with the browser tool this session has, in order, as `/ards-code-review` will. Every scenario that can run on sample data must pass now; fix the build or the contract until it does. Scenarios that need the real backend (a saved record, a server error) are for after wiring: say which. Then check outside the flow ([references/impact.md](references/impact.md), sections 2–4): before-and-after screenshots of every screen in `## Affected`, the scenarios of old contracts that use the changed files, and the project's own checks. Fix any regression before going on, or show it to the designer. Without a browser tool, say plainly that the scenarios and screens were not checked.
7. **Show the designer** the changed screens in the running app and the contract: what was replaced, then scenario by scenario. Report any accessibility problem you saw (for example low contrast or a missing label) and let the designer decide. Change and repeat from step 3 until they approve. If they ask for a video, record it now (`/ards-record`), before the commit.
8. **Save the change to the batch** once the designer approves it: ask "Save this change to the batch?" and, on yes, make **one local commit** with exactly this change — its code and sample files, and nothing else (stage the files by name; never `git add -A`; never a contract, video or anything under `.ards/` or `.git/ards/`). Message: `Design: <what changed> (contract <id>)`. A change to an existing contract's flow is its own commit too, with the new version. Nothing is pushed. The contract stays in `.git/ards/<batch>/contracts/<id>.md`. Read the batch again and make sure the commit shows under its contract and no file is left outside every contract. Then tell the designer what is in the batch so far and that the pull request opens when they say so.
9. **Open the pull request** only when the designer says so ("open the PR", "that's all"): follow `/ards-pr`. For each change the pull request carries the changed code with static data; its description carries the contract and a link to the video, if one was recorded.

## When something does not fit

- The request needs logic (a new API call, new data, saving, permissions): build the interface with sample data, describe the missing logic in the contract's `## Integration`, and say so.
- The request is a product decision, not a design one (who may see a screen, what a filter really queries): build what can be seen, and list the open question for the developer and the PM in the pull request.
- The project has nothing to build it from: say so and propose the closest composition of what exists; do not add a library to get it.
- The app does not start: say what fails; fixing the project's setup is the developers' work.
