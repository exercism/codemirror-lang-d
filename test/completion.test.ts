// These tests put the cursor at the `‸` in each snippet of code and ask every
// completion source the language provides what it would offer there.

import { expect, test } from "bun:test";
import { EditorState } from "@codemirror/state";
import { ensureSyntaxTree } from "@codemirror/language";
import { CompletionContext } from "@codemirror/autocomplete";
import type { CompletionResult, CompletionSource } from "@codemirror/autocomplete";
import { d } from "../dist/index.js";

async function labelsAt(code: string, explicit = false) {
  const pos = code.indexOf("‸");
  const doc = code.slice(0, pos) + code.slice(pos + 1);
  // A new state parses for a short time and then stops, which on a busy machine
  // leaves the tree unfinished. This finishes the parse, and the empty
  // transaction hands the finished tree to the state.
  const created = EditorState.create({ doc, extensions: [d()] });
  ensureSyntaxTree(created, doc.length, 5000);
  const state = created.update({}).state;
  const context = new CompletionContext(state, pos, explicit);
  const sources = state.languageDataAt<CompletionSource>("autocomplete", pos);
  const labels: string[] = [];
  for (const source of sources) {
    const result = (await source(context)) as CompletionResult | null;
    if (result) for (const option of result.options) labels.push(option.label);
  }
  return labels;
}

async function offers(code: string, ...names: string[]) {
  const labels = await labelsAt(code);
  for (const name of names) expect(labels).toContain(name);
}

async function withholds(code: string, ...names: string[]) {
  const labels = await labelsAt(code);
  for (const name of names) expect(labels).not.toContain(name);
}

test("keywords and snippets are offered", async () => {
  await offers("void f() { fore‸ }", "foreach", "foreach_reverse");
  await offers("void f() { imm‸ }", "immutable");
  await offers("void f() { sw‸ }", "switch");
  await offers("unit‸", "unittest");
  await offers("str‸", "struct", "string");
  await offers("mod‸", "module");
});

test("snippets cover the common constructs", async () => {
  const labels = await labelsAt("‸", true);
  for (const name of ["module", "import", "function", "struct", "class", "if", "foreach", "for", "while", "switch", "unittest"])
    expect(labels).toContain(name);
});

test("common Phobos functions are offered", async () => {
  await offers("void f() { writ‸ }", "writeln", "writefln");
  await offers("void f() { auto x = it‸ }", "iota");
  await offers("void f() { auto x = can‸ }", "canFind");
  await offers("void f() { auto x = to‸ }", "to", "toUpper");
  await offers("void f() { auto x = str‸ }", "strip");
});

test("after a dot, properties and functions for uniform call syntax are offered", async () => {
  await offers("void f() { xs.‸ }", "length", "map", "filter", "sort", "array");
  await offers("void f() { s.str‸ }", "strip", "stringof");
  await withholds("void f() { xs.‸ }", "foreach", "immutable");
});

test("after a dot, fields and methods declared in the file are offered", async () => {
  const code = "struct Point\n{\n    int x, y;\n    double norm() { return 0; }\n}\n\nvoid f(Point p) { p.‸ }";
  await offers(code, "x", "y", "norm");
  await offers("enum Color { red, green }\n\nauto c = Color.‸;", "red", "green");
});

test("module names are offered in an import", async () => {
  await offers("import ‸", "std");
  await offers("import std.‸", "stdio", "algorithm", "range", "string", "conv");
  await offers("import std.algorithm.‸", "searching", "iteration");
  await withholds("import std.‸", "writeln", "foreach");
});

test("after a colon, an import offers the names its module has", async () => {
  await offers("import std.stdio : ‸", "writeln", "writefln");
  await offers("import std.algorithm : map, ‸", "filter", "sort");
  await offers("import std.algorithm.searching : ‸", "canFind");
  await withholds("import std.stdio : ‸", "map");
});

test("top-level declarations are offered everywhere", async () => {
  await offers("int twice(int x) { return x * 2; }\n\nvoid main() { tw‸ }", "twice");
  await offers("void main() { li‸ }\n\nenum limit = 10;", "limit");
  await offers("struct Point { int x; }\n\nvoid f() { Po‸ }", "Point");
  await offers("enum Color { red }\n\nvoid f() { Col‸ }", "Color");
  await offers("alias Strings = string[];\n\nStr‸", "Strings");
  await offers("import std.stdio : wl = writeln;\n\nvoid f() { w‸ }", "wl");
});

test("parameters are offered in their own function only", async () => {
  await offers("int area(int width, int height) { return wid‸; }", "width", "height");
  await withholds("int area(int width) { return width; }\n\nint other() { return wid‸; }", "width");
  await offers("T sum(T)(T[] values) { T total; return val‸; }", "values", "T", "total");
});

test("local variables are offered from their declaration onwards", async () => {
  await offers("void f()\n{\n    int tally = 0;\n    tal‸\n}", "tally");
  await withholds("void f()\n{\n    tal‸\n    int tally = 0;\n}", "tally");
  await withholds("void f() { int tally; }\n\nvoid g() { tal‸ }", "tally");
});

test("loop variables and lambda parameters are offered in their bodies", async () => {
  await offers("void f() { foreach (i, letter; word) { let‸ } }", "letter", "i");
  await withholds("void f() { foreach (letter; word) {} let‸ }", "letter");
  await offers("void f() { for (int index = 0; index < 3; index++) { ind‸ } }", "index");
  await offers("auto r = xs.map!(item => ite‸);", "item");
  await offers("auto r = xs.fold!((total, next) => tot‸);", "total", "next");
  await offers("void f() { try {} catch (Exception error) { err‸ } }", "error");
});

test("members of a class are offered inside its methods", async () => {
  const code = "class Counter\n{\n    private int total;\n    void add(int n) { tot‸ }\n    int get() { return total; }\n}";
  await offers(code, "total", "get", "n");
});

test("nothing is offered inside strings and comments", async () => {
  await withholds('enum limit = 1;\n\nauto s = "li‸";', "limit", "writeln");
  await withholds("enum limit = 1;\n\n// li‸", "limit", "foreach");
  await withholds("enum limit = 1;\n\n/+ li‸ +/", "limit");
  await withholds("enum limit = 1;\n\nauto c = 'l‸';", "limit");
});

test("the name being declared is not offered back", async () => {
  await withholds("void f() { int coun‸ }", "coun");
});
