// The "design system only" rule: every UI element in the project's source comes
// from HeroUI. Plain layout tags (div, section, ul…) are allowed; controls, text,
// overlays, raw colours and other UI libraries are not.
import { importsOf, parseSource, stringOf, walk } from "./ast.mjs";
import { matchesAny, walkFiles } from "./common.mjs";

const REPLACE_WITH = {
  button: "Button",
  input: "Input / TextField, Checkbox, Switch, RadioGroup, Slider",
  textarea: "TextArea",
  select: "Select",
  option: "Select / ListBox items",
  label: "Label",
  a: "Link",
  form: "Form",
  fieldset: "Fieldset",
  dialog: "Modal / AlertDialog",
  table: "Table",
  thead: "Table",
  tbody: "Table",
  tr: "Table",
  td: "Table",
  th: "Table",
  hr: "Separator",
  progress: "ProgressBar",
  meter: "Meter",
  details: "Disclosure / Accordion",
  summary: "Disclosure / Accordion",
  kbd: "Kbd",
  h1: "Typography",
  h2: "Typography",
  h3: "Typography",
  h4: "Typography",
  h5: "Typography",
  h6: "Typography",
  p: "Typography",
  code: "Typography",
};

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

const DEFAULT_ALLOWED_IMPORTS = ["@heroui/react", "react", "react-dom", "@gravity-ui/icons"];

/** Every violation of the rule in one file: [{ line, message }]. */
export function violationsIn(root, rel, allowedImports) {
  const out = [];
  const ast = parseSource(root, rel);
  const sources = new Map(importsOf(ast).map((item) => [item.local, item.source]));
  const foreign = new Set(); // each foreign package is reported once per file
  const isAllowed = (source) =>
    source.startsWith(".") || source.startsWith("@/") || source.startsWith("~/") || allowedImports.some((name) => source === name || source.startsWith(`${name}/`));

  walk(ast.program, (node) => {
    if (node.type !== "JSXElement") return;
    const opening = node.openingElement;
    const line = opening.loc.start.line;
    let nameNode = opening.name;
    while (nameNode.type === "JSXMemberExpression") nameNode = nameNode.object;
    const tag = nameNode.name;
    const attrs = opening.attributes.filter((attr) => attr.type === "JSXAttribute");

    if (/^[a-z]/.test(tag)) {
      if (REPLACE_WITH[tag]) out.push({ line, message: `<${tag}> is hand-written; use HeroUI ${REPLACE_WITH[tag]}` });
      const handler = attrs.find((attr) => /^on[A-Z]/.test(attr.name.name));
      if (handler && !REPLACE_WITH[tag]) out.push({ line, message: `<${tag}> has ${handler.name.name}; interactive elements must be HeroUI components` });
      const role = attrs.find((attr) => attr.name.name === "role" || attr.name.name === "tabIndex");
      if (role && !REPLACE_WITH[tag]) out.push({ line, message: `<${tag}> sets ${role.name.name}; use the HeroUI component with that behaviour` });
    } else {
      const source = sources.get(tag);
      if (source && !isAllowed(source) && !foreign.has(source)) {
        foreign.add(source);
        out.push({ line, message: `<${tag}> comes from "${source}", which is not the design system` });
      }
    }

    for (const attr of attrs) {
      if (attr.name.name === "style") out.push({ line, message: `inline style on <${tag}>; use tokens and HeroUI props` });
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
        if (palette) out.push({ line: at, message: `"${palette[0].trim()}" is a raw palette colour; use a semantic token (bg-accent, text-muted, border-border…)` });
        for (const [pattern, label] of [...RAW_COLOURS, ...RAW_CLASSES]) if (pattern.test(text)) out.push({ line: at, message: `${label} in className; use a semantic token` });
      });
    }
  });
  return out;
}

export function sourceFiles(root, config) {
  const globs = config.sourceGlobs ?? ["src/**/*.tsx", "src/**/*.jsx"];
  return walkFiles(root, (rel) => matchesAny(rel, globs));
}

/** Checks for the review: FAIL everywhere, WARN in files listed as not migrated yet. */
export function checkDesignSystemOnly(root, config) {
  const allowed = [...DEFAULT_ALLOWED_IMPORTS, ...(config.allowedImports ?? [])];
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
  const allowed = [...DEFAULT_ALLOWED_IMPORTS, ...(config.allowedImports ?? [])];
  return sourceFiles(root, config).filter((rel) => violationsIn(root, rel, allowed).length > 0);
}

/** The rule in words, built from the same lists the check uses. */
export function ruleText() {
  const tags = Object.keys(REPLACE_WITH).filter((tag) => !/^h[2-6]$|^t(head|body|r|d|h)$|^option$|^summary$/.test(tag)).map((tag) => `<${tag === "h1" ? "h1>–<h6" : tag}>`);
  return [
    "Every UI element comes from HeroUI: controls, text (`Typography`), fields, navigation, cards, overlays, feedback.",
    `No hand-written ${tags.map((tag) => `\`${tag}\``).join(", ")}.`,
    "No event handlers, `role` or `tabIndex` on plain tags such as `<div>` or `<span>`; no inline styles; no raw palette classes (`bg-blue-600`), hex colours, colour functions, arbitrary values or `!important`; no other UI library.",
    "Plain tags are for layout only (`div`, `section`, `ul`).",
  ].join(" ");
}
