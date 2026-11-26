// The "design system only" rule: every control, field, overlay and piece of navigation
// in the project's source comes from the shadcn/ui components in the project's ui folder
// (components.json aliases.ui). Plain layout and text tags (div, section, ul, h1–h6, p,
// span…) are allowed with semantic token classes; hand-written controls, raw colours and
// other UI libraries are not. The ui folder itself is shadcn source and is not checked.
import { importsOf, parseSource, stringOf, walk } from "./ast.mjs";
import { matchesAny, walkFiles } from "./common.mjs";
import { designSystemFiles, iconPackages, uiLocation } from "./shadcn.mjs";

const REPLACE_WITH = {
  button: "Button",
  input: "Input, Checkbox, Switch, RadioGroup or Slider",
  textarea: "Textarea",
  select: "Select or NativeSelect",
  option: "SelectItem / NativeSelectOption",
  label: "Label or FieldLabel",
  a: "Button asChild (wrapping the link) or NavigationMenu",
  fieldset: "FieldSet with FieldLegend",
  legend: "FieldLegend",
  dialog: "Dialog, AlertDialog, Sheet or Drawer",
  table: "Table",
  thead: "TableHeader",
  tbody: "TableBody",
  tr: "TableRow",
  td: "TableCell",
  th: "TableHead",
  hr: "Separator",
  progress: "Progress",
  meter: "Progress",
  details: "Accordion or Collapsible",
  summary: "AccordionTrigger or CollapsibleTrigger",
  kbd: "Kbd",
};

/** Plain tags that may carry a handler: a form submits through onSubmit (FieldGroup + Field inside). */
const HANDLER_OK = { form: ["onSubmit", "onReset"] };

const PALETTE =
  /(?:^|[\s:])(?:bg|text|border|ring|outline|divide|from|via|to|fill|stroke|shadow|decoration|accent|caret|placeholder)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|black|white)(?:-\d{2,3})?(?:\/\d+)?(?=\s|$)/;
const RAW_COLOURS = [
  [/#[0-9a-fA-F]{3,8}\b/, "a hex colour"],
  [/\b(?:rgba?|hsla?|oklch|oklab)\(/, "a raw colour function"],
];
const RAW_CLASSES = [
  [/!important|(?:^|\s)!\w[\w-]*|\b[\w:-]+!(?=\s|$)/, "an !important override"],
  [/\b[\w:-]+-\[[^\]]+\]/, "a Tailwind arbitrary value"],
];

const BASE_ALLOWED_IMPORTS = ["react", "react-dom"];

/** Packages any source file may import: React, the project's icon library, and the config's allowedImports. */
function allowedImportsFor(root, config) {
  return [...BASE_ALLOWED_IMPORTS, ...iconPackages(root), ...(config.allowedImports ?? [])];
}

/** Every violation of the rule in one file: [{ line, message }]. */
export function violationsIn(root, rel, allowedImports) {
  const out = [];
  const ast = parseSource(root, rel);
  const sources = new Map(importsOf(ast).map((item) => [item.local, item.source]));
  const foreign = new Set(); // each foreign package is reported once per file
  const isAllowed = (source) =>
    source.startsWith(".") || source.startsWith("@/") || source.startsWith("~/") || allowedImports.some((name) => source === name || source.startsWith(`${name}/`));

  // A tag rendered as the direct child of an `asChild` element (Radix Slot) is that
  // component's own markup: <Button asChild><a href="…">…</a></Button>.
  const slotted = new Set();
  walk(ast.program, (node) => {
    if (node.type !== "JSXElement") return;
    if (!node.openingElement.attributes.some((attr) => attr.type === "JSXAttribute" && attr.name.name === "asChild" && attr.value?.expression?.value !== false)) return;
    for (const child of node.children) if (child.type === "JSXElement") slotted.add(child);
  });

  walk(ast.program, (node) => {
    if (node.type !== "JSXElement") return;
    const opening = node.openingElement;
    const line = opening.loc.start.line;
    let nameNode = opening.name;
    while (nameNode.type === "JSXMemberExpression") nameNode = nameNode.object;
    const tag = nameNode.name;
    const attrs = opening.attributes.filter((attr) => attr.type === "JSXAttribute");

    if (/^[a-z]/.test(tag) && !slotted.has(node)) {
      if (REPLACE_WITH[tag]) out.push({ line, message: `<${tag}> is hand-written; use the shadcn/ui ${REPLACE_WITH[tag]}` });
      const handler = attrs.find((attr) => /^on[A-Z]/.test(attr.name.name) && !(HANDLER_OK[tag] ?? []).includes(attr.name.name));
      if (handler && !REPLACE_WITH[tag]) out.push({ line, message: `<${tag}> has ${handler.name.name}; interactive elements must be shadcn/ui components` });
      const role = attrs.find((attr) => attr.name.name === "role" || attr.name.name === "tabIndex");
      if (role && !REPLACE_WITH[tag]) out.push({ line, message: `<${tag}> sets ${role.name.name}; use the shadcn/ui component with that behaviour` });
    } else {
      const source = sources.get(tag);
      if (source && !isAllowed(source) && !foreign.has(source)) {
        foreign.add(source);
        out.push({ line, message: `<${tag}> comes from "${source}", which is not the design system; use the shadcn/ui components in the ui folder (add one with shadcn add)` });
      }
    }

    for (const attr of attrs) {
      if (attr.name.name === "style") out.push({ line, message: `inline style on <${tag}>; use semantic token classes and component variants` });
      const isClass = attr.name.name === "className" || attr.name.name === "class";
      walk(attr.value, (inner) => {
        const text = stringOf(inner);
        if (text === null) return;
        const at = inner.loc.start.line;
        if (!isClass) {
          // Any other prop: a raw colour is still a raw colour (fill="#fff", color="rgb(…)").
          for (const [pattern, label] of RAW_COLOURS) if (pattern.test(text)) out.push({ line: at, message: `${label} in ${attr.name.name}; use a semantic token` });
          return;
        }
        const palette = text.match(PALETTE);
        if (palette) out.push({ line: at, message: `"${palette[0].trim()}" is a raw palette colour; use a semantic token (bg-primary, text-muted-foreground, border-border…)` });
        for (const [pattern, label] of [...RAW_COLOURS, ...RAW_CLASSES]) if (pattern.test(text)) out.push({ line: at, message: `${label} in className; use a semantic token` });
      });
    }
  });
  return out;
}

/** The project's source files, without the shadcn components themselves (the ui folder). */
export function sourceFiles(root, config) {
  const globs = config.sourceGlobs ?? ["src/**/*.tsx", "src/**/*.jsx"];
  const ui = `${uiLocation(root).dir}/`;
  const fromDesignSystem = designSystemFiles(root);
  return walkFiles(root, (rel) => matchesAny(rel, globs) && !rel.startsWith(ui) && !fromDesignSystem.has(rel));
}

/** Checks for the review: FAIL everywhere, WARN in files listed as not migrated yet. */
export function checkDesignSystemOnly(root, config) {
  const allowed = allowedImportsFor(root, config);
  const legacy = new Set(config.legacy ?? []);
  const checks = [];
  const files = sourceFiles(root, config);
  for (const rel of files) {
    for (const item of violationsIn(root, rel, allowed)) {
      checks.push({ id: "design-system-only", status: legacy.has(rel) ? "warn" : "fail", message: legacy.has(rel) ? `${item.message} (file not migrated yet)` : item.message, file: rel, line: item.line });
    }
  }
  if (checks.length === 0) checks.push({ id: "design-system-only", status: "pass", message: `${files.length} source file(s) use only the design system` });
  return checks;
}

export function legacyFiles(root, config) {
  const allowed = allowedImportsFor(root, config);
  return sourceFiles(root, config).filter((rel) => violationsIn(root, rel, allowed).length > 0);
}

/** The rule in words, built from the same lists the check uses. */
export function ruleText() {
  const tags = Object.keys(REPLACE_WITH).filter((tag) => !/^t(head|body|r|d|h)$|^option$|^summary$|^legend$|^meter$/.test(tag)).map((tag) => `\`<${tag}>\``);
  return [
    "Every control, field, overlay, feedback element and piece of navigation comes from the shadcn/ui components in the ui folder (`components.json` → `aliases.ui`), added with `shadcn add`.",
    `No hand-written ${tags.join(", ")}; a tag passed to a component with \`asChild\` (\`<Button asChild><a …>\`) is fine.`,
    "No event handlers, `role` or `tabIndex` on plain tags (a `<form onSubmit>` is fine); no inline styles; no raw palette classes (`bg-blue-600`), hex colours, colour functions, arbitrary values or `!important`; no other UI library and no direct `radix-ui` import outside the ui folder.",
    "Plain tags are for layout and text (`div`, `section`, `ul`, `h1`–`h6`, `p`, `span`), styled only with semantic tokens (`text-muted-foreground`, `bg-card`).",
  ].join(" ");
}
