// The grammar tests check the tree. These check what the tree is for: that the
// highlighter tags the right nodes, that new lines are indented, and that
// blocks fold.

import { expect, test } from "bun:test";
import { highlightTree, tagHighlighter, tags as t } from "@lezer/highlight";
import { EditorState } from "@codemirror/state";
import { ensureSyntaxTree, foldable, getIndentation, indentUnit } from "@codemirror/language";
import { d, dLanguage } from "../dist/index.js";

const probe = tagHighlighter([
  { tag: t.moduleKeyword, class: "module" },
  { tag: t.controlKeyword, class: "control" },
  { tag: t.definitionKeyword, class: "definition" },
  { tag: t.modifier, class: "modifier" },
  { tag: t.operatorKeyword, class: "operatorKeyword" },
  { tag: t.self, class: "self" },
  { tag: t.bool, class: "bool" },
  { tag: t.null, class: "null" },
  { tag: t.number, class: "number" },
  { tag: t.string, class: "string" },
  { tag: t.character, class: "char" },
  { tag: t.lineComment, class: "lineComment" },
  { tag: t.blockComment, class: "blockComment" },
  { tag: t.namespace, class: "namespace" },
  { tag: t.function(t.definition(t.variableName)), class: "defFunction" },
  { tag: t.definition(t.variableName), class: "defVariable" },
  { tag: t.function(t.variableName), class: "call" },
  { tag: t.function(t.propertyName), class: "methodCall" },
  { tag: t.variableName, class: "variable" },
  { tag: t.definition(t.typeName), class: "defType" },
  { tag: t.standard(t.typeName), class: "primitive" },
  { tag: t.typeName, class: "type" },
  { tag: t.propertyName, class: "property" },
  { tag: t.meta, class: "meta" },
  { tag: t.arithmeticOperator, class: "arith" },
  { tag: t.compareOperator, class: "compare" },
  { tag: t.logicOperator, class: "logic" },
  { tag: t.updateOperator, class: "update" },
  { tag: t.definitionOperator, class: "assign" },
  { tag: t.operator, class: "operator" },
]);

function classes(code: string) {
  const tree = dLanguage.parser.parse(code);
  const found: { [text: string]: string } = {};
  highlightTree(tree, probe, (from, to, cls) => {
    found[code.slice(from, to)] = cls;
  });
  return found;
}

test("the highlighter tags each kind of token", () => {
  const code = [
    "module leap;",
    "import std.stdio;",
    "/* block */",
    "struct Point { int x; }",
    "pure bool isLeap(immutable Year year) @safe",
    "{",
    "    // note",
    "    auto s = \"text\" ~ 'c';",
    "    if (year.value % 4 == 0 && true) return this is null;",
    "    writeln(s.strip());",
    "    count += 1.5;",
    "    return cast(int) year;",
    "}",
  ].join("\n");
  const found = classes(code);
  expect(found["module"]).toBe("module");
  expect(found["import"]).toBe("module");
  expect(found["leap"]).toBe("namespace");
  expect(found["stdio"]).toBe("namespace");
  expect(found["/* block */"]).toBe("blockComment");
  expect(found["struct"]).toBe("definition");
  expect(found["Point"]).toBe("defType");
  expect(found["int"]).toBe("primitive");
  expect(found["x"]).toBe("defVariable");
  expect(found["pure"]).toBe("modifier");
  expect(found["immutable"]).toBe("modifier");
  expect(found["isLeap"]).toBe("defFunction");
  expect(found["Year"]).toBe("type");
  expect(found["year"]).toBe("variable");
  expect(found["safe"]).toBe("meta");
  expect(found["// note"]).toBe("lineComment");
  expect(found["auto"]).toBe("modifier");
  expect(found["s"]).toBe("variable");
  expect(found['"text"']).toBe("string");
  expect(found["'c'"]).toBe("char");
  expect(found["if"]).toBe("control");
  expect(found["value"]).toBe("property");
  expect(found["%"]).toBe("arith");
  expect(found["=="]).toBe("compare");
  expect(found["&&"]).toBe("logic");
  expect(found["true"]).toBe("bool");
  expect(found["this"]).toBe("self");
  expect(found["is"]).toBe("operatorKeyword");
  expect(found["null"]).toBe("null");
  expect(found["writeln"]).toBe("call");
  expect(found["strip"]).toBe("methodCall");
  expect(found["+="]).toBe("update");
  expect(found["1.5"]).toBe("number");
  expect(found["cast"]).toBe("operatorKeyword");
  expect(found["="]).toBe("assign");
  expect(found["~"]).toBe("operator");
});

test("declared names are tagged as definitions", () => {
  const found = classes("auto f(int count) { auto total = 0; foreach (item; xs) {} }");
  expect(found["count"]).toBe("defVariable");
  expect(found["total"]).toBe("defVariable");
  expect(found["item"]).toBe("defVariable");
  expect(classes("auto g = (y) => 1;")["y"]).toBe("defVariable");
  expect(classes("auto g = z => 1;")["z"]).toBe("defVariable");
});

function stateFor(doc: string) {
  const state = EditorState.create({ doc, extensions: [d(), indentUnit.of("    ")] });
  ensureSyntaxTree(state, doc.length, 5000);
  return state.update({}).state;
}

function indentAt(code: string) {
  const pos = code.indexOf("‸");
  const doc = code.slice(0, pos) + code.slice(pos + 1);
  return getIndentation(stateFor(doc), pos);
}

test("new lines are indented inside blocks", () => {
  expect(indentAt("void f()\n{\n‸\n}")).toBe(4);
  expect(indentAt("void f()\n{\n    if (x)\n    {\n‸\n    }\n}")).toBe(8);
  expect(indentAt("struct S\n{\n‸\n}")).toBe(4);
  expect(indentAt("void f()\n{\n‸}")).toBe(0);
  expect(indentAt("void f()\n{\n    if (x)\n‸\n}")).toBe(8);
});

test("case labels sit one step into a switch, and their statements two", () => {
  const code = "void f()\n{\n    switch (x)\n    {\n‸\n    }\n}";
  expect(indentAt(code)).toBe(12);
  expect(indentAt("void f()\n{\n    switch (x)\n    {\n‸case 1:\n    }\n}")).toBe(8);
});

test("blocks, aggregates and comments fold", () => {
  const code = "struct S\n{\n    int x;\n}\n\nvoid f()\n{\n    return;\n}\n\n/+\n note\n+/\n";
  const state = stateFor(code);
  expect(foldable(state, 0, state.doc.line(1).to)).not.toBeNull();
  expect(foldable(state, state.doc.line(6).from, state.doc.line(6).to)).not.toBeNull();
  expect(foldable(state, state.doc.line(11).from, state.doc.line(11).to)).not.toBeNull();
});
