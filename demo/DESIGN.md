---
name: shadcn/ui standard theme
style: "radix-vega"
baseColor: "neutral"
modes: [light, dark]
source: "src/index.css"
---

# Design guide

The interface is built from shadcn/ui components (`src/components/ui/`) on the standard shadcn theme (`radix-vega` style, Phosphor icons). The CSS in `src/index.css` is the source of truth; this file explains it for designers and agents. ARDS regenerates the token table when the theme changes.

## Principles

- Compose screens from existing components before anything custom: settings = Tabs + Card + form fields; lists = Card or Table.
- Use built-in variants (`variant="outline"`, `size="sm"`) before classes. `className` is for layout (flex, gap, width), not for colours or typography of a component.
- Buttons show the pointer cursor (rule in `src/index.css`); menu items keep the standard shadcn cursor.
- One strong action per area (`variant="default"`); secondary actions `outline`, `secondary` or `ghost`; destructive actions `destructive`.
- Keep focus visible, every control labelled (`FieldLabel`), and dialogs titled.

## Colours

Semantic tokens only. Raw values are for design handoff; never put them in code. Dark mode is the `dark` class on `<html>`; never write `dark:` colour overrides.

| Utilities | Light / dark | Purpose |
| --- | --- | --- |
| `bg-background` `text-foreground` | `oklch(1 0 0)` / `oklch(0.145 0 0)` | Page canvas and primary text |
| `bg-card` `text-card-foreground` | `oklch(1 0 0)` / `oklch(0.205 0 0)` | Cards and non-floating containers |
| `bg-popover` `text-popover-foreground` | `oklch(1 0 0)` / `oklch(0.205 0 0)` | Popovers, menus, dialogs |
| `bg-primary` `text-primary-foreground` | `oklch(0.205 0 0)` / `oklch(0.922 0 0)` | Primary actions, selected states, active accents |
| `bg-secondary` `text-secondary-foreground` | `oklch(0.97 0 0)` / `oklch(0.269 0 0)` | Secondary actions |
| `bg-muted` `text-muted-foreground` | `oklch(0.97 0 0)` / `oklch(0.269 0 0)` | Subdued surfaces; `text-muted-foreground` for supporting text |
| `bg-accent` `text-accent-foreground` | `oklch(0.97 0 0)` / `oklch(0.269 0 0)` | Hover and highlighted items in menus and lists |
| `bg-destructive` | `oklch(0.577 0.245 27.325)` / `oklch(0.704 0.191 22.216)` | Errors and destructive actions |
| `border-border`, `border-input`, `ring-ring` | `oklch(0.922 0 0)` / `oklch(1 0 0 / 10%)` | Borders, field outlines, focus rings |

Charts use `chart-1` … `chart-5`; the sidebar has its own `sidebar-*` set.

## Shape and type

- Radius: `--radius` = `0.625rem`; components derive `rounded-sm` … `rounded-4xl` from it.
- Font: the theme's `font-sans` (and `font-heading` for headings). Headings and text are plain `h1`–`h6` and `p` with semantic classes, e.g. `text-2xl font-semibold`, `text-sm text-muted-foreground`.
- Spacing: Tailwind's scale with `flex` / `grid` and `gap-*`; no `space-x-*` / `space-y-*`.

## Components

- **Forms:** `FieldGroup` → `Field` → `FieldLabel` + control + `FieldDescription` / `FieldError`. Invalid: `data-invalid` on `Field`, `aria-invalid` on the control.
- **Pending actions:** `Button` with `disabled` and a `Spinner` (`data-icon="inline-start"`).
- **Feedback:** `Alert` for inline results, `AlertDialog` for confirmations, `Sonner` for toasts.
- **Overlays:** `Dialog`, `Sheet`, `Drawer`, `Popover`, `DropdownMenu`, `Tooltip` — always with a title; no manual `z-index`.
- **Icons:** the project's icon library (`phosphor`, `@phosphor-icons/react`), inside buttons with `data-icon`.

## Do not

- Hand-write a control the ui folder has (button, input, select, dialog, table…).
- Use raw palette classes (`bg-blue-600`), hex or `oklch()` values, arbitrary values or `!important` in product code.
- Edit the standard tokens in `src/index.css`; connect a theme instead.

## References

- Components: https://ui.shadcn.com/docs/components
- Theming: https://ui.shadcn.com/docs/theming
- CLI: https://ui.shadcn.com/docs/cli
