# Newo Product Design System

The interface of Newo's product is built from **shadcn/ui** components (style `radix-vega`, Phosphor icons, Geist font) with the **Newo theme**. There are no custom components: every screen is a composition of the stock shadcn components below, and the look comes only from the theme's tokens.

> Status: draft. The theme is not final yet; token values will change, token names will not.

## Rules

1. **Only shadcn components.** Every control, field, overlay, feedback element and piece of navigation is a component from this system (`@/components/ui/*`). Never hand-write a button, input, select, label, link, dialog, table or menu.
2. **Only tokens.** Colours, radius and type come from the theme: `bg-background`, `text-muted-foreground`, `bg-primary`, `border-border`, `rounded-lg`, `font-sans`. No hex or `oklch()` values, no raw palette classes (`bg-blue-600`), no arbitrary values (`w-[317px]`), no inline styles, no `!important`.
3. **Built-in variants first.** Use a component's own `variant` and `size` (`variant="outline"`, `size="sm"`) before any class. `className` is for layout (flex, grid, gap, width), never for a component's colours or type.
4. **One strong action per area.** One `Button` with the default variant; secondary actions `outline`, `secondary` or `ghost`; destructive actions `destructive` and confirmed with `AlertDialog`.
5. **Accessible by default.** Every field has a `FieldLabel`, every overlay has a title, focus stays visible, text keeps 4.5:1 contrast in light and dark.

## Tokens

| Utility | Purpose |
| --- | --- |
| `bg-background` `text-foreground` | Page canvas and primary text |
| `bg-card` `text-card-foreground` | Cards and non-floating containers |
| `bg-popover` `text-popover-foreground` | Popovers, menus, dialogs |
| `bg-primary` `text-primary-foreground` | The main action, selected states |
| `bg-secondary` `text-secondary-foreground` | Secondary actions |
| `bg-muted` `text-muted-foreground` | Subdued surfaces; supporting text |
| `bg-accent` `text-accent-foreground` | Hover and highlighted items in menus and lists |
| `bg-destructive` `text-destructive` | Errors and destructive actions |
| `border-border` `border-input` `ring-ring` | Borders, field outlines, focus rings |
| `chart-1` … `chart-5` | Data series in charts, in order |
| `sidebar-*` | The app sidebar's own surface, text, accent and border |

- **Radius:** `--radius` is the base; components use `rounded-sm` … `rounded-4xl`, derived from it.
- **Type:** `font-sans` (Geist) for everything, `font-heading` for headings. Headings and text are plain `h1`–`h6` and `p` with semantic classes, e.g. `text-2xl font-semibold`, `text-sm text-muted-foreground`.
- **Spacing:** Tailwind's scale through `flex` / `grid` and `gap-*`; no `space-x-*` / `space-y-*`.
- **Dark mode:** the `dark` class on `<html>` (or `data-theme="dark"`). Never write `dark:` colour overrides; the tokens switch by themselves.

## Recipes

- **Forms:** `FieldGroup` → `Field` → `FieldLabel` + control + `FieldDescription` / `FieldError`. Invalid: `data-invalid` on `Field`, `aria-invalid` on the control. Option sets are `ToggleGroup` or `RadioGroup`.
- **Settings page:** `Tabs` + `Card` per group + fields; one primary `Button` per card footer.
- **Lists:** `Table` with `Badge` for status, `Pagination` below, `Empty` when there are no rows, `Skeleton` while loading.
- **Pending actions:** `Button` with `disabled` and a `Spinner` (`data-icon="inline-start"`).
- **Feedback:** `Alert` for inline results, `AlertDialog` for confirmations, `Sonner` (`toast()`) for short notices.
- **Overlays:** `Dialog`, `Sheet`, `Drawer`, `Popover`, `DropdownMenu`, `Tooltip`; always titled; no manual `z-index`.
- **Navigation:** `Sidebar` for the app shell, `Breadcrumb` for location, `Tabs` within a page.
- **Icons:** Phosphor (`@phosphor-icons/react`), inside buttons with `data-icon="inline-start"` or `"inline-end"`.
- **Conversation (calls, chats):** `MessageScroller` → `Message` + `Bubble`, `Attachment` for files.

## Components

Actions: Button, ButtonGroup, Toggle, ToggleGroup, Badge, Kbd. Inputs: Field, Label, Input, InputGroup, InputOTP, Textarea, Select, NativeSelect, Combobox, Checkbox, RadioGroup, Switch, Slider, Calendar. Navigation: Tabs, Breadcrumb, Pagination, NavigationMenu, Menubar, Sidebar. Data display: Card, Table, Chart, Item, Avatar, Accordion, Collapsible, Carousel, ScrollArea, Resizable, AspectRatio, Separator, CodeBlock, Trace. Feedback: Alert, Sonner, Progress, Spinner, Skeleton, Empty. Overlays: Dialog, AlertDialog, Sheet, Drawer, Popover, HoverCard, Tooltip, DropdownMenu, ContextMenu, Command. Conversation: MessageScroller, Message, Bubble, Attachment, Marker, Questionnaire. Utility: Direction.

## Do not

- Hand-write a control this system has.
- Restyle a component's colours or type with `className`.
- Add a component that is not in this system; ask the design-system owner instead.
- Put real customer data, phone numbers or names in examples.

---

## For maintainers

- **Style:** edit only `src/theme.css`, through a pull request. Nothing else sets the look.
- **Components:** stock shadcn, never edited by hand. A weekly workflow opens a pull request with shadcn's updates.
- **Registry:** this repository is the shadcn registry `@newo` (see `registry.json`, built into `public/r/`). Projects install from it by tag.
- **Claude:** the "Product Design System" in Claude is published from `main` with `/design-sync`.
- Step-by-step: [RUNBOOK.md](./RUNBOOK.md).
