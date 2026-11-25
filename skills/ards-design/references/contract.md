# The ARDS contract

A contract is one JSON file, `.ards/contracts/<id>.contract.json`, written by `/ards-design` and checked by `/ards-code-review`. The schema is `schema/contract.schema.json` in the plugin root; `scripts/validate-contract.mjs` adds the rules a schema cannot express.

## Fields

| Field | Meaning |
| --- | --- |
| `ardsVersion` | Always `"0.1"`. |
| `id` | kebab-case; equals the file name and `target.anchor`. |
| `title`, `summary` | Plain words: what changed. `summary` goes into the pull request. |
| `kind` | `replace`, `new-component`, `new-screen`, `modify`, or `theme`. |
| `createdAt`, `createdBy`, `baseCommit`, `herouiVersion` | Date, git name and email of the designer, commit the change started from, installed HeroUI version. |
| `target.file` | File that holds the element with `data-ards-id`. |
| `target.export` | Name of the presentational component, when the element lives in one. |
| `target.usedIn` | Screens that render `target.export`. Developer slots are checked there. |
| `target.route` | Where the element can be seen in the running app, e.g. `#/settings` or `settings`. |
| `component` | `name` and `import` of the HeroUI component; `lockedProps` (literal values that must stay); optional `className` (the only class string allowed) and `children` (a fixed text label). |
| `before` | What was there: a description and, if useful, the old snippet with its wiring. |
| `states` | Every state the designer approved. See below. |
| `ownership.locked` | Human-readable list of what the developer must not change. |
| `ownership.open` | Developer slots: `prop`, `kind` (`handler`, `binding`, `data`), `description`, `required`. |
| `a11y` | `role`, accessible `name`, `keyboard` keys, `focusVisible`. |
| `responsive.viewports` | Name, width, height. Default: mobile 375×812, tablet 768×1024, desktop 1280×800. |
| `invariants` | Rules that keep HeroUI intact; normally all five. |
| `theme` | Only for `kind: "theme"`: `files`, `changes`, `affectedContracts`. |

## States

- `via: "props"` — reached by props; needs `props` (use `{}` for the default) and an entry of the same name in the preview file.
- `via: "interaction"` — reached by the pointer or keyboard from another state (`from`, default `"default"`); `interaction` is `hover`, `focus-visible` or `pressed`.
- `expect.attributes` — attributes the element must carry in that state. Take the names from the component's docs page. For Button in HeroUI 3.2: `data-hovered="true"`, `data-pressed="true"`, `data-focus-visible="true"`, `data-pending="true"`, and `disabled=""` when disabled.
- `expect.text` — the visible text in that state.
- A state named `default` is required. Include every interaction state the component has and every data state the screen can reach (pending, disabled, error, empty, selected).

## Invariants

| Name | Enforced as |
| --- | --- |
| `heroui-import-only` | The element's component is imported from `component.import`. |
| `no-inline-style` | No `style` attribute on the element. |
| `no-class-override` | `className` is absent, or exactly `component.className`. |
| `no-hardcoded-values` | No hex colours, colour functions or `!important` in the component file; no arbitrary or important Tailwind classes. |
| `no-bem-override-outside-theme` | The component's BEM class (`.button…`) is not restyled in CSS outside `themePaths`. |

## Preview file

```tsx
// .ards/previews/<id>.preview.tsx
import { SaveButton } from "../../src/components/SaveButton";

export const states = {
  default: <SaveButton />,
  pending: <SaveButton isPending />,
  disabled: <SaveButton isDisabled />,
};
```

It must import the real component, so that the review renders the developer's code and not a copy.

## Who may change what

Contracts, previews, baselines, the theme files and `.ards/theme.lock.json` are changed only by people listed in `designers` in `.ards/config.json`. The review fails when a commit by anyone else touches them, or when a developer has uncommitted edits to them.
