# The contract

Every flow a designer or PM changes has **one contract**: `.ards/contracts/<id>.md`. A pull request carries the contracts of every change in its batch (see `/ards-pr`), each in its own commit. A contract describes the whole flow the designer or PM built, end to end, in plain words: what a person does and what they must see. Components affect each other — a new button opens a drawer, a choice in the drawer changes the filter, the filter changes the list — so the contract follows that whole cycle, not one element and not one state at a time.

After the developer wires the business logic, `/ards-code-review` walks every scenario of the contract on the real, wired screen. That walk is the check.

## Layout

```markdown
# <Flow name> contract · v<N>

<One paragraph: what the user does in this flow. Then what this version changed, naming
the scenarios it touched, e.g. "In v3, a failed save keeps the entered values (S06).">

## Scope

- `src/screens/AgentsScreen.tsx`
- `src/components/AgentFilters.tsx`
- `src/components/AgentFiltersDrawer.tsx`

## Integration

<Everything the developer must wire, with nothing left to guess: each call or endpoint with
its exact signature and payload, what resolves and what rejects, which errors the user sees
and how; each sample file (`<Name>.sample.ts`) and the real data that replaces it; local
state that must survive (a filter kept in the URL, say).>

## Acceptance scenarios

| ID | Action or condition | Expected observation |
| --- | --- | --- |
| S01 | Open Agents. | … |
| S02 | … | … |

## Verification

<How to run the scenarios on the wired screen: where to control slow and failed responses
(at the HTTP boundary, or by making the adapter reject), what else to check after a
success (that the record was saved, that the URL changed).>
```

## Rules

- **One per flow.** The id is kebab-case and names the flow (`agents-filters`, `settings-save`). If a change extends a flow that already has a contract — in this batch or merged earlier — update that contract to the next version instead of starting a second one, so the review still walks the whole flow, old scenarios included. Two different flows get two contracts, even in one pull request.
- **Title.** `# <name> contract · v<N>`. Start at `v1`. The first paragraph says what this version changed, with scenario IDs in parentheses.
- **Scope.** One bullet per source file the flow runs through, as `` `path` ``: screens, components, sample files. Every path must exist. It tells the reviewer where to look and tells `/ards-update` which contracts an update of a shadcn component touches. List a file from `src/components/ui/` too when the change adds or edits that component.
- **Integration.** Name every call (`send({ email, user, message }): Promise<void>`), what is trimmed or optional, when it resolves, every way it fails, and the error the user sees. A retry is a new attempt. List each sample file and what replaces it.
- **Scenarios follow the flow, in order.** One row per observable step: the first open, every path through the flow (the button → the drawer opens → a choice → the filter and the list change), validation, keyboard use, pending, success, every failure, retry, and the effect on the other components the change touches. The ID is a short prefix and two digits (`F01`, `S12`), unique in the file; keep IDs stable across versions and never reuse a removed one.
- **Observations are things one can see or hear:** exact visible text in quotes, what opens or closes, which items a list shows, focus, what is disabled or read-only, how many requests were sent, what an assistive technology announces. Not implementation details.
- **Write only what is true** for the design on this branch. If a scenario cannot be triggered yet (no way to make the server fail), keep it and say in Verification how to force it.

## Who may change it

Contracts are changed only by people listed in `designers` in `.ards/config.json`. The review fails when a commit by anyone else touches one, or when a developer has uncommitted edits to one; a hook stops a developer's agent from editing them.

## Example

`feedback-flow.md` at the root of the ARDS repository is a complete example: a feedback form with validation, pending, success, failure, retry, a rating, a user picker and a secondary button, in thirteen scenarios.
