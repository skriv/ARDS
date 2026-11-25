<!-- ards:start (managed by ARDS; edit .ards/config.json, not this block) -->
## UI rules for this project (ARDS)

- **Design system only (HeroUI v3.2.8).** Every UI element comes from HeroUI: controls, text (`Typography`), fields, navigation, cards, overlays, feedback. No hand-written `<button>`, `<input>`, `<textarea>`, `<select>`, `<label>`, `<a>`, `<form>`, `<fieldset>`, `<dialog>`, `<table>`, `<hr>`, `<progress>`, `<meter>`, `<details>`, `<kbd>`, `<h1>–<h6>`, `<p>`, `<code>`. No event handlers, `role` or `tabIndex` on plain tags such as `<div>` or `<span>`; no inline styles; no raw palette classes (`bg-blue-600`), hex colours, colour functions, arbitrary values or `!important`; no other UI library. Plain tags are for layout only (`div`, `section`, `ul`).
- **Theme.** The active theme is `heroui-default` (see `.ards/config.json`). `heroui-default` is the standard HeroUI theme with no overrides. A custom theme is a separate folder in `src/themes/<name>/`, connected with `theme.mjs connect`.
- **Read before you build.** HeroUI is available locally, matched to the installed version:
  - `.ards/heroui/docs/llms.txt` — index of every component and guide; read the component page before using it.
  - `.ards/heroui/components.json` — every component with its docs, source, style file and BEM classes.
  - `.ards/heroui/tokens.json` and `.ards/heroui/themes/` — theme tokens, the standard theme, Theme Builder presets.
  - `.ards/heroui/source/` — component source (`react/`) and style source (`styles/`).
  - [DESIGN.md](./DESIGN.md) — visual and interaction guidance; follow it.
- **Contracts.** Design changes are made with `/ards-design`; each pull request carries one contract, `.ards/contracts/<id>.md`: the whole flow the change builds, as scenarios. `/ards-code-review` walks every scenario on the wired screen.
<!-- ards:end -->
