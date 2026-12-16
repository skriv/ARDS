# The project's code rules and tests

A design pull request goes straight to the project's own review, human or automated, the moment it opens. It must pass that review on its own when the change is interface only, and fail it only for what is clearly the developer's (sample data still in place, logic not wired). This page is how. Read it before building, and again before saving a change.

## 1. Read the project's rules first

Before writing any code, read what the project says about how code is written:

- `CLAUDE.md`, `AGENTS.md`, `CONTRIBUTING.md`, `REVIEW.md` at the root and in the folders you touch, and every rule file they point to for the kind of code you are about to write (components, styling, localization, naming, tests);
- the lint, format and type-check config the project uses;
- two or three neighbouring files of the same kind (a sibling component, its test), to see how the rules are applied.

Follow them as you write, with the severity the project gives them. They win over any habit of yours. If a rule cannot be followed for a real reason, stop and tell the designer before writing a workaround. Tell the designer in one line which rules apply ("this project uses its component library, Tailwind classes, translated text in every language and tests for every change in behaviour").

## 2. Write the code the way the project's review expects

- **Its components and styling.** The project's component library and its styling system (classes, tokens, theme), no inline styles, no one-off constants for sizes or colours when the styling system can hold them.
- **Text.** Every visible string goes where the project keeps text: through its localization, with the key in every language file the project has. No hard-coded text where the project translates.
- **Names follow the role.** When a component changes what it is (a button becomes a menu item), rename it, its folder, its file and every import. A name that no longer says what the thing is will be flagged.
- **One owner per look.** Two places with the same markup or the same class list: make one owner (a shared component, or a variant of one the project has), unless the project's rules say otherwise.
- **Types the project already has.** Props and sample data use the project's existing types for its data; never a parallel copy of a type that already exists.
- **No explanatory comments** unless the project's code uses them; explanations go into the contract and the pull request description.

## 3. Tests for a change in behaviour

A change only to how something looks (colour, spacing, size, font) needs no new test. A change to how something **behaves** in the interface needs tests in the same commit, written by you:

- **What counts as interface behaviour:** what opens and closes and how (click, hover, keyboard), focus and its order, Escape and Enter, what is selected, disabled, hidden or shown for given props, the pending look of a control, which text is shown, what a control calls when used (the handler it was given). Every scenario of the contract that runs on sample data or on the props the screen already passes is one.
- **Not yours:** loading, saving, server errors, retries, permissions, anything that needs real data or a new call. Write those scenarios into the contract's `## Integration` under "Tests to add after wiring", with their scenario IDs.
- **How:**
  1. Read the project's rules for tests (often its own folder of rule files) and the tests next to the code you changed. Use the same test level, file names, helpers and style. Mock only what the project's rules allow to be mocked.
  2. One test per scenario, or one table of cases per scenario group, named after what a person does and sees. Act the way a person does (open the menu before choosing an item) and assert exactly what they see.
  3. A test must fail without the new behaviour: check that by breaking the behaviour once (or reasoning it through line by line when that cannot be run), then restore it.
  4. Never test sample data itself: it is replaced at wiring, and its tests would go with it.
- **Existing tests that the change touches:** run them. If one still passes without doing what a person now does (it clicks an item without opening the menu, it finds a control that is now hidden), rewrite it to act as a person does. A test that broke because the interface changed is updated in the same commit; a test that broke because behaviour you did not mean to change changed is a regression: fix the code, not the test.

Test files are project code: they go into the change's commit and into the contract's `## Scope`.

## 4. Run the project's checks before saving

Before a change is saved to the batch, run everything the project expects before code is handed over: the checks its `CLAUDE.md`/`AGENTS.md` name (for example a rules script), type checks, lint, format, and the tests of the parts you touched, the ones you wrote included. Each failure:

- in your code or your tests: fix it;
- in what is the developer's (a rule about data loading, a missing backend test): write it into `## Integration`, and tell the designer in one line;
- unrelated to the change (it fails the same way on the base branch): mention it and go on.

Report the result to the designer in one or two lines. Never skip a check to save time, and never call the change finished with a failing check in your code.

## 5. What the project's review will say

- **Interface only** (look, or behaviour with its tests): the review should pass without the developer.
- **Sample data or logic still to wire:** the review will fail until the developer wires it and adds the tests listed in `## Integration`. That is expected; the pull request description says so in one line (batch.md, "The pull request description").

The review is the project's; ARDS has no review of its own. When the review asks for a change to the design, it comes back to the designer as a new commit of that contract (`/ards-pr`, step 6).
