// Reading the project's source: one parser setup and one tree walk for every script.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "../vendor/babel-parser.mjs";

export function parseSource(root, rel) {
  return parse(readFileSync(join(root, rel), "utf8"), { sourceType: "module", plugins: ["typescript", "jsx"], errorRecovery: true });
}

export function walk(node, visit) {
  if (!node || typeof node.type !== "string") return;
  visit(node);
  for (const key of Object.keys(node)) {
    if (key === "loc") continue;
    const child = node[key];
    if (Array.isArray(child)) child.forEach((item) => walk(item, visit));
    else if (child && typeof child === "object") walk(child, visit);
  }
}

/** <Card.Header> -> "Card.Header" */
export const jsxName = (name) => (name.type === "JSXMemberExpression" ? `${jsxName(name.object)}.${name.property.name}` : name.name);

/** Value imports of a file: [{ local, imported, source }]. Type-only imports are left out. */
export function importsOf(ast) {
  const list = [];
  for (const node of ast.program.body) {
    if (node.type !== "ImportDeclaration" || node.importKind === "type") continue;
    for (const spec of node.specifiers) {
      if (spec.importKind === "type") continue;
      list.push({ local: spec.local.name, imported: spec.type === "ImportSpecifier" ? spec.imported.name : null, source: node.source.value });
    }
  }
  return list;
}

/** A string literal or a piece of a template literal, else null. */
export const stringOf = (node) => (node.type === "StringLiteral" ? node.value : node.type === "TemplateElement" ? node.value.raw : null);
