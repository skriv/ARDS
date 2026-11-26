---
name: ards-design
description: Designer / PM workflow of ARDS — make any UI change in the project with shadcn/ui components, from one element to a whole screen (replace or restyle an element, build a widget or a new component, update an existing component such as filters, add menu items, build a new screen, change the theme), with static sample data instead of business logic, and write the contract of the flow — the whole flow as scenarios — that the developer's work is later reviewed against. Changes made one after another collect in one batch (one branch, one commit per contract) until the designer says to open the pull request. Use for requests like "replace this button with a shadcn component", "build a call statistics widget", "update the filters", "add a menu item", "make a new screen", "change the accent colour", "/ards-design".
---

# Design a change and write its contract

You are working for a designer or PM. They describe a change in plain words — anything from one button to a whole new screen — and you build it in code with static sample data, and leave behind one contract that tells the developer the whole flow they must make work and everything they must wire. Speak to the user in their language, without code jargon.

`<ARDS>` is the plugin root: two levels above this file. Run scripts from the project root. If `.ards/config.json` is missing, run `/ards-init` first. If `.ards/local.json` says `developer`, stop: design changes and their contracts are made by a designer.

Read [references/contract.md](references/contract.md) before writing the contract. Each flow has **one contract**, `.ards/contracts/<id>.md`, covering the whole flow the change builds — components affect each other (a button opens a drawer, the drawer changes the filter), so the contract follows the full cycle, never one element or one state.

**Batches.** A designer usually makes several changes in a row: an icon, then the log-out button, then a filter. They all go into one **batch** — everything made until the designer says "open the pull request" — on one branch `design/<batch>`, with **one commit per contract** (its code, its contract and its video together). Nothing leaves the computer until then; the pull request is opened once, at the end, with `/ards-pr`. `node <ARDS>/scripts/batch.mjs status` shows the batch: its contracts and commits, files several contracts share, and changes outside every contract.

## Rules of the role

- **Design system only — always.** Every control, field, overlay and piece of navigation comes from the shadcn/ui components in `src/components/ui/`; the exact rule is in the ARDS block of the project's `CLAUDE.md` and is enforced by the `design-system-only` check in `static-check.mjs`. It is not limited to the element the user asked about: **when you touch a screen, convert the whole screen**, including its headings, text and surrounding controls, and everything the screen renders. Never hand back a screen that mixes shadcn/ui with hand-written controls. Headings and text are plain `h1`–`h6` / `p` with semantic token classes (`text-2xl font-semibold`, `text-sm text-muted-foreground`). The check must pass before you show the result. When a converted file was listed under `legacy` in `.ards/config.json`, remove it from the list.
- If no shadcn component fits, search the registry first (`shadcn search @shadcn -q "<what>"`, blocks included), then compose it from shadcn components; if that is impossible, stop and tell the user rather than hand-rolling it. A third-party registry (`@v0`, `@acme`…) needs the user's yes: its code comes into the project.

- **Build the interface, not the logic.** Markup, shadcn/ui components, layout, text, local UI state (an open dialog, a selected tab, a filled field) and navigation entries are yours. Business logic is the developer's: no API calls, stores, data fetching, persistence, permissions or route guards. Existing handlers stay in the screen file; everything the developer must wire goes into the contract's `## Integration`.
- **Static data stands in for the backend.** Whatever a real screen would load (a list of agents, call statistics, filter options, the current user) is shown with realistic sample data in a file next to the screen or component, `<Name>.sample.ts`, and passed in through props — never fetched. Each sample file is listed in the contract's `## Integration` with the real data that replaces it. Cover the cases the designer cares about with sample variants too: empty, one item, many, a long name.
- **Navigation is presentation.** Adding a screen, a tab or a menu item is allowed the same way the existing ones are declared (the same router file, nav config or tab list). Anything beyond that — guards, redirects, permissions, data loaders — is the developer's, listed in `## Integration`.
- **Work with shadcn/ui the agent-ready way.** Components are source code in the project, added by the CLI. Run every command with the project's runner (`pnpm dlx shadcn@latest …`, `npx shadcn@latest …`).
  - Before the first change in a session: `node <ARDS>/scripts/shadcn-kit.mjs status` (setup is complete) and `shadcn info --json` (base Radix, icon library, installed components, paths).
  - Choose from the docs, never from memory: `shadcn docs <component>`, `shadcn search @shadcn -q "<what>"`, `shadcn view <item>`, or the tools of the `shadcn` MCP server. Follow the `shadcn` skill in `.claude/skills/shadcn/` (its rules files): `FieldGroup` + `Field` for forms, `ToggleGroup` for option sets, full `Card` composition, titled dialogs, `asChild` for custom triggers (the base is Radix), built-in variants before classes, `className` for layout only, `Spinner` + `disabled` for pending buttons.
  - A component that is not installed yet: `shadcn add <name>` — never write or copy a file into `src/components/ui/` by hand. Include each new ui file in the contract's `## Scope`.
  - Changing an installed component (a new variant, say) is a design change: edit it in `src/components/ui/`, list the file in `## Scope`. Never `shadcn add --overwrite` an existing component without showing `shadcn add <name> --diff` and getting a yes: it replaces local edits.
- Follow `DESIGN.md`. Use semantic tokens (`bg-primary`, `text-muted-foreground`, `border-border`) and component variants.
- **One contract per flow, whatever its size.** One button or a whole screen, the contract describes the full flow the change creates, including its effect on components it did not create (a new drawer that changes an existing filter and list). Several flows in one batch are several contracts, each in its own commit.

## What a designer can ask for

Any UI change. Size the work to the request; the steps are the same for all of them, and each flow has one contract, covering the whole flow.

| Request | What you build | What the contract's scenarios cover |
| --- | --- | --- |
| Replace or restyle one element ("make Save a shadcn button") | The element in place, on shadcn/ui, keeping its wiring | The flow around it: using it, what it triggers, success and failure |
| Update an existing component ("update the filters", "add a status filter") | The changed component with its new states and handlers | Every way through the component and how the list, counts or other parts of the screen react |
| Build a widget ("a call statistics card", "a recent calls list") | A presentational component in `src/components/` composed only of shadcn/ui, fed by sample data through props | The widget with each data case (empty, one, many), its actions and their effect on the screen |
| Build a new component the design system lacks ("a time-slot picker") | First `shadcn search` for one; otherwise a reusable component in `src/components/` composed of shadcn parts; if they cannot express it, stop and say so | Its behaviour where it is used: keyboard, selection, limits, what it changes |
| Add menu items or tabs | The entries, declared like the existing ones, and the destination | Reaching the destination by pointer and keyboard, what is selected, going back |
| Build a new screen ("an Analytics screen") | The screen file, its navigation entry, its widgets and sample data, all on shadcn/ui | The screen from first open through every action, across its widgets |
| Change the theme | See "Theme changes" below | Every screen still reads and works in the new theme |

One request may combine several rows ("add a Filters button that opens a drawer, and the drawer's choices change the agents list"). It is still one change: one contract that walks the button → drawer → filter → list cycle, one commit in the batch.

## Steps

1. **Understand the request and plan it.** Find the screens and components involved; if two candidates fit, show both and ask. Trace what the change affects beyond what it creates: what each new control opens, changes or refreshes. For anything bigger than one element, tell the designer the plan in plain words before building: what will appear where, which sample data it shows, how it affects the rest of the screen, and what the developer will have to wire. Build after they agree.
   **Find the batch.** Run `node <ARDS>/scripts/batch.mjs status`. Contracts that already went out must never ride along in a new batch, so:
   - **Open batch** (a `design/…` branch, not CLOSED): this change joins it. Do not ask.
   - **CLOSED batch** (it already has a pull request, or was pushed): it is not yours to add to. Only a fix that the review of that pull request asked for goes there, as a new commit of that contract. Anything else starts a new batch.
   - **On `baseBranch`**, or the batch is CLOSED: start a new batch. Ask once for a short name (suggest one from the request, e.g. `sidebar-polish`), then `node <ARDS>/scripts/batch.mjs start <name>`. It **stacks** the new batch on the designer's newest open batch (or starts from an up-to-date `baseBranch` when none is open), so the app keeps showing every change they made, while the new batch holds only the new ones. Tell the designer in one line: "your changes from PR #N stay visible; this batch will hold only the new ones". It refuses while there are uncommitted changes: say what they are and ask before saving or stashing them.
   - **SYNC** in `status` (the parent batch's pull request was merged): run `batch.mjs sync`, tell the designer the plan, and on yes `sync --apply`.
   - **Same flow again:** if the request changes a flow that already has a contract, this change updates that contract to the next version — do it without asking, and tell the designer ("this is a change to the log-out flow, so its contract becomes v2"). This holds for contracts in this batch and in `baseBranch`. A contract listed as **inherited** (from an open parent pull request) or under **other open pull requests** is different: it went out already, so never change it in this batch. Tell the designer it is in pull request #N and ask: put the change into that pull request's branch as the next version (a fix for that review), or wait until it is merged. A new flow gets a new contract.
2. **Choose the components and their props** from the docs. Say in one sentence per part what you chose and why. Reuse a component the project already has when it fits.
3. **Build it.**
   - Every part with data-driven states (pending, disabled, error, empty, selected) or handlers lives in a presentational component in `src/components/` whose props are those states, the data and the handlers. The screen keeps its logic, or for a new screen its sample data and local UI state, and renders the components.
   - Put sample data in `<Name>.sample.ts` and pass it through props (see the rules above). Local UI state (open, selected, typed) is fine and makes the flow work end to end; anything that needs the backend is the developer's.
   - When you replace something already wired, carry the wiring over one to one (the same handler, the same state) so the screen keeps working.
4. **Write the contract** `.ards/contracts/<id>.md` (see [references/contract.md](references/contract.md)). Read the code you built first, so every scenario matches what the screen really does. Walk the flow in order and write a scenario for each step, including the effect on the components the change did not create. List every file in `## Scope`, and in `## Integration` every call and every sample file the developer must replace. If the change extends a flow that already has a contract, update that one to the next version instead.
5. **Check it.**
   - `node <ARDS>/scripts/validate-contract.mjs <id>`
   - `node <ARDS>/scripts/static-check.mjs --phase design` — sample data shows as SKIP; anything FAIL is yours to fix.
   - The project's build.
6. **Walk the scenarios yourself** in the running app with `agent-browser`, in order, as `/ards-code-review` will. Every scenario that can run on sample data must pass now; fix the build or the contract until it does. Scenarios that need the real backend (a saved record, a server error) are for after wiring: say which.
7. **Show the designer** the changed screens in the running app and the contract, scenario by scenario. Report any accessibility problem you saw (for example low contrast or a missing label) and let the designer decide. Change and repeat from step 3 until they approve. If they ask for a video, record it now (`/ards-record`), before the commit.
8. **Save the change to the batch** once the designer approves it: ask "Save this change to the batch?" and, on yes, make **one local commit** with exactly this change — its code, sample files, its contract and its video, and nothing else (stage the files by name; never `git add -A`). Message: `Design: <what changed> (contract <id>)`. A change to an existing contract's flow is its own commit too, with the new version. Nothing is pushed. Run `batch.mjs status` and make sure the commit shows under its contract and no file is left outside every contract. Then tell the designer what is in the batch so far and that the pull request opens when they say so.
9. **Open the pull request** only when the designer says so ("open the PR", "that's all"): follow `/ards-pr`. It checks the whole batch, builds the description from every contract and opens one pull request. For each change the pull request carries:
   - **The changed code with static data:** components, screens, navigation entries and sample files, so the flow runs before any business logic is wired.
   - **The contract** `.ards/contracts/<id>.md`: the developer's work is checked against it after the logic is wired.
   - **The video** `.ards/recordings/<id>.mp4`, if one was recorded in this session (`/ards-record`). Commit it with the rest; it is not optional when it exists.

   The description is built by `node <ARDS>/scripts/batch.mjs pr-body`: a table of the changes, what each version changed, then every `## Integration` section — what the developer must wire, sample data first.

## Theme changes

**First: does the project use a company design system?** If `.ards/config.json` has `designSystem` (for Newo: "Newo Product Design System", registry `@newo`), the theme and every component come from that design system's repository, pinned to a release in `components.json`. Then nothing in this section applies:
- The look is not changed in this project, not even one token. Say so plainly: the style lives in `src/theme.css` of the design-system repo (`designSystem.repo`), and every project and Claude's "Product Design System" take it from there.
- Offer the way that works: a pull request to that repo changing `src/theme.css` (light and dark), reviewed by the design-system owner; after its release, `/ards-update` brings the new version here. Open that pull request only on the user's yes, in a separate checkout of the design-system repo, never from this project.
- A component that this project lacks comes from the design system too: `shadcn add <registry>/<name>` (for example `shadcn add @newo/calendar`). A component the design system does not have is a request to its owner, not a component written here.
- `theme.mjs connect` refuses in such a project; do not work around it.

Without `designSystem`, the rest of this section applies.

The theme is every file matched by `themePaths` in `.ards/config.json`.

**The default is the standard shadcn theme** (`"theme": "shadcn-default"` in `.ards/config.json`): the tokens `shadcn init` wrote into the main CSS (`:root` for light, `.dark` for dark, OKLCH values), recorded in `.ards/theme.base.json`. Every new project and every new screen or component starts on it. Leave it unless the user explicitly asks for a different theme or a specific token change — a request like "make it look nicer" or "match our brand" is not explicit enough; ask what should change. Even a single token change is a custom theme: it goes in a theme folder and is connected with `theme.mjs`, so the standard tokens in the main CSS are never edited (the `theme` check fails if they are).

1. **A custom theme is a separate thing, connected separately.** It lives in its own folder, `src/themes/<name>/index.css`, never as edits of the main CSS.
   - The file overrides the shadcn tokens (`--primary`, `--primary-foreground`, `--ring`, `--radius`, `--chart-1`…, `--sidebar-*`; names in `.ards/theme.base.json`) under `html:root` for light and `html.dark` for dark. Those selectors beat the standard `:root` / `.dark`. Change a token and its `-foreground` pair together and keep the contrast; keep focus rings visible.
   - A new token (say `--warning`) is defined in both selectors and mapped with `@theme inline { --color-warning: var(--warning); }` in the same file.
   - The user brings a preset from https://ui.shadcn.com/create: `shadcn preset decode <code> --json` names its parts (theme, base colour, radius, font); open `shadcn preset url <code>` and ask the user for the theme CSS it shows, then move its `:root` / `.dark` values into the theme folder under `html:root` / `html.dark`. Do not run `shadcn apply`: it rewrites the main CSS.
   - Connect: `node <ARDS>/scripts/theme.mjs connect <name>` (or `--from <folder>` for a ready theme folder). Back to the standard theme: `theme.mjs disconnect`. `theme.mjs status` shows the active theme.
   - Component variants are not theme: they live in the component in `src/components/ui/`.
2. Update `DESIGN.md` so it matches the CSS (the token table: old and new values). The CSS is the source of truth.
3. Write the theme change's contract: what changed in the theme (each token, old and new value, light and dark) in the first paragraph and `## Integration`, the theme files in `## Scope`, and scenarios that open every screen and check it still reads and works (text, focus, states, light and dark).
4. Run `node <ARDS>/scripts/review.mjs`, walk the scenarios, and show the result.
5. Validate, then save it to the batch as its own commit (step 8 above).

## Updating shadcn components

Use `/ards-update`: it compares the project's components with the registry, shows each difference, overwrites only the components the user approves, and walks the affected contracts again. Do not run `shadcn add --overwrite` by hand in the middle of design work.

## When something does not fit

- The request needs logic (a new API call, new data, saving, permissions): build the interface with sample data, describe the missing logic in the contract's `## Integration`, and say so.
- The request is a product decision, not a design one (who may see a screen, what a filter really queries): build what can be seen, and list the open question for the developer and the PM in the pull request.
- No shadcn component or registry item fits: say so and propose the closest composition; do not hand-roll a look-alike.
- The stack blocks it (React < 19, Tailwind < 4): stop and explain.
