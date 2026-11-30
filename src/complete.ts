import {
  Completion,
  CompletionContext,
  CompletionResult,
  CompletionSource,
  completeFromList,
  ifNotIn,
  snippetCompletion as snip,
} from "@codemirror/autocomplete";
import { syntaxTree } from "@codemirror/language";
import { Text } from "@codemirror/state";
import { NodeWeakMap, SyntaxNode } from "@lezer/common";
import { builtinTypes, modules, properties, submodules } from "./phobos";
import { onlyAtCursor } from "./typed-word";

/// Snippets for the constructs people write most often in D.
export const snippets: readonly Completion[] = [
  snip("module ${name};", { label: "module", detail: "declaration", type: "keyword" }),
  snip("import ${std.stdio};", { label: "import", detail: "module", type: "keyword" }),
  snip("import ${std.algorithm} : ${names};", { label: "import", detail: "selected names", type: "keyword" }),
  snip("${void} ${name}(${params})\n{\n\t${}\n}", { label: "function", detail: "definition", type: "keyword" }),
  snip("struct ${Name}\n{\n\t${}\n}", { label: "struct", detail: "definition", type: "keyword" }),
  snip("class ${Name}\n{\n\tthis(${params})\n\t{\n\t\t${}\n\t}\n}", { label: "class", detail: "definition", type: "keyword" }),
  snip("enum ${Name}\n{\n\t${first},\n\t${second}\n}", { label: "enum", detail: "definition", type: "keyword" }),
  snip("if (${condition})\n{\n\t${}\n}", { label: "if", detail: "block", type: "keyword" }),
  snip("if (${condition})\n{\n\t${}\n}\nelse\n{\n\t${}\n}", { label: "if", detail: "/ else block", type: "keyword" }),
  snip("foreach (${item}; ${items})\n{\n\t${}\n}", { label: "foreach", detail: "loop", type: "keyword" }),
  snip("foreach (${i}; ${0} .. ${n})\n{\n\t${}\n}", { label: "foreach", detail: "range loop", type: "keyword" }),
  snip("for (${int} ${i} = ${0}; ${i} < ${n}; ${i}++)\n{\n\t${}\n}", { label: "for", detail: "loop", type: "keyword" }),
  snip("while (${condition})\n{\n\t${}\n}", { label: "while", detail: "loop", type: "keyword" }),
  snip("switch (${value})\n{\n\tcase ${first}:\n\t\t${}\n\t\tbreak;\n\tdefault:\n\t\tbreak;\n}", {
    label: "switch",
    detail: "statement",
    type: "keyword",
  }),
  snip("unittest\n{\n\tassert(${});\n}", { label: "unittest", detail: "block", type: "keyword" }),
  snip("void main()\n{\n\t${}\n}", { label: "main", detail: "function", type: "keyword" }),
];

const keywords = (
  "abstract alias align asm assert auto body bool break byte case cast catch char class const " +
  "continue dchar debug default delegate deprecated do double else enum export extern false final " +
  "finally float for foreach foreach_reverse function goto if immutable import in inout int interface " +
  "invariant is lazy long mixin module new nothrow null out override package pragma private protected " +
  "public pure real ref return scope shared short static struct super switch synchronized template " +
  "this throw true try typeid typeof ubyte uint ulong union unittest ushort version void wchar while " +
  "with __traits __gshared __FILE__ __LINE__ __MODULE__ __FUNCTION__"
)
  .split(" ")
  .map((label) => ({ label, type: "keyword" }));

function phobosCompletions(): Completion[] {
  const seen = new Set<string>();
  const found: Completion[] = [];
  const add = (label: string, type: string, detail: string) => {
    if (seen.has(label)) return;
    seen.add(label);
    found.push({ label, type, detail });
  };
  for (const [name, members] of Object.entries(modules)) {
    for (const label of members.functions) add(label, "function", name);
    for (const label of members.types ?? []) add(label, "type", name);
    for (const label of members.constants ?? []) add(label, "constant", name);
  }
  return found;
}

const phobos = phobosCompletions();
const phobosFunctions = phobos.filter((c) => c.type == "function");
const builtins = builtinTypes.map((label) => ({ label, type: "type" }));
const propertyCompletions = properties.map((label) => ({ label, type: "property" }));

const dontComplete = [
  "String",
  "TokenString",
  "DelimitedString",
  "Character",
  "LineComment",
  "BlockComment",
  "NestingComment",
  "AsmBody",
];

const Identifier = /^\w*$/;

// The word straight after a dot names a member, so the sources for bare names
// leave it to `memberCompletionSource`.
function afterDot(context: CompletionContext) {
  const word = context.matchBefore(/\w*/);
  const from = word ? word.from : context.pos;
  return from > 0 && context.state.sliceDoc(from - 1, from) == ".";
}

function inImport(context: CompletionContext) {
  for (let node: SyntaxNode | null = syntaxTree(context.state).resolveInner(context.pos, -1); node; node = node.parent)
    if (node.name == "ImportDeclaration" || node.name == "ModuleDeclaration") return true;
  return false;
}

function inIgnored(context: CompletionContext) {
  return dontComplete.includes(syntaxTree(context.state).resolveInner(context.pos, -1).name);
}

const fixedNames = completeFromList([...snippets, ...keywords, ...builtins, ...phobos]);

/// Keywords, snippets, the built-in types and the common Phobos functions. It
/// offers nothing inside strings and comments, after a dot, or in an import.
export const dCompletion: CompletionSource = ifNotIn(dontComplete, (context) =>
  afterDot(context) || inImport(context) ? null : fixedNames(context)
);

// ── Imports ───────────────────────────────────────────────────────────────────

const topModules = ["std", "core"];

/// Module names in an `import`, and after `import std.algorithm :` the names
/// that module offers.
export const importCompletionSource: CompletionSource = (context) => {
  if (inIgnored(context)) return null;
  const line = context.state.doc.lineAt(context.pos);
  const before = line.text.slice(0, context.pos - line.from);

  const binding = /\bimport\s+([\w.]+)\s*:\s*(?:\w+\s*(?:=\s*\w+\s*)?,\s*)*(\w*)$/.exec(before);
  if (binding) {
    const members = modules[binding[1]] ?? modules[binding[1].replace(/\.\w+$/, "")];
    if (!members) return null;
    const options = [
      ...members.functions.map((label) => ({ label, type: "function" })),
      ...(members.types ?? []).map((label) => ({ label, type: "type" })),
      ...(members.constants ?? []).map((label) => ({ label, type: "constant" })),
    ];
    return { from: context.pos - binding[2].length, options, validFor: Identifier };
  }

  const path = /\bimport\s+(?:[\w.]+\s*(?:=\s*[\w.]+\s*)?,\s*)*(?:\w+\s*=\s*)?([\w.]*)$/.exec(before);
  if (!path) return null;
  const typed = path[1];
  const lastDot = typed.lastIndexOf(".");
  const from = context.pos - (typed.length - lastDot - 1);
  if (lastDot < 0) return { from, options: topModules.map((label) => ({ label, type: "namespace" })), validFor: Identifier };
  const prefix = typed.slice(0, lastDot + 1);
  const seen = new Set<string>();
  const options: Completion[] = [];
  const parts = submodules[typed.slice(0, lastDot)] ?? [];
  const names = [...Object.keys(modules), ...parts.map((part) => prefix + part)];
  for (const name of names) {
    if (!name.startsWith(prefix)) continue;
    const label = name.slice(prefix.length).split(".")[0];
    if (seen.has(label)) continue;
    seen.add(label);
    options.push({ label, type: "namespace" });
  }
  return options.length ? { from, options, validFor: Identifier } : null;
};

// ── Members ───────────────────────────────────────────────────────────────────

// The fields, methods and enum members declared anywhere in the file, and the
// functions at the top level, which uniform call syntax lets any value call
// after a dot.
function declaredMembers(doc: Text, top: SyntaxNode): Completion[] {
  const seen = new Set<string>();
  const found: Completion[] = [];
  const add = (node: SyntaxNode | null, type: string) => {
    if (!node) return;
    const label = doc.sliceString(node.from, node.to);
    if (!label || seen.has(label)) return;
    seen.add(label);
    found.push({ label, type });
  };
  const walk = (node: SyntaxNode, inAggregate: boolean) => {
    for (let ch = node.firstChild; ch; ch = ch.nextSibling) {
      if (ch.name == "FunctionDeclaration") {
        if (inAggregate || node.name == "Program") add(ch.getChild("FunctionName"), inAggregate ? "method" : "function");
      } else if (ch.name == "VariableDeclaration" && inAggregate) {
        for (const name of ch.getChildren("VariableName")) add(name, "property");
      } else if (ch.name == "EnumMember") {
        add(ch.getChild("PropertyName"), "enum");
      } else if (ch.name == "AggregateBody") {
        walk(ch, true);
      } else if (ch.name != "Block" || transparent(ch)) {
        walk(ch, inAggregate);
      }
    }
  };
  walk(top, false);
  return found;
}

/// After a dot: the properties every value has, the Phobos functions (which
/// uniform call syntax lets a value call as `xs.sort`), and the members and
/// functions declared in the file.
export const memberCompletionSource: CompletionSource = (context) => {
  if (inIgnored(context) || inImport(context) || !afterDot(context)) return null;
  const word = context.matchBefore(/\w*/);
  const from = word ? word.from : context.pos;
  // `1..5` is a range, and the dot here is the second of the two.
  if (/\.\.$/.test(context.state.sliceDoc(from - 2, from))) return null;
  const members = declaredMembers(context.state.doc, syntaxTree(context.state).topNode);
  return {
    from,
    options: [...members, ...propertyCompletions, ...phobosFunctions],
    validFor: Identifier,
  };
};

// ── Names declared in the file ────────────────────────────────────────────────

// Every node here opens a scope: the names it binds are visible inside it and
// nowhere else.
const ScopeNodes = new Set([
  "Program",
  "Block",
  "AggregateBody",
  "FunctionDeclaration",
  "Constructor",
  "Destructor",
  "Lambda",
  "ForeachStatement",
  "ForStatement",
  "IfStatement",
  "WhileStatement",
  "CatchClause",
  "StructDeclaration",
  "ClassDeclaration",
  "InterfaceDeclaration",
  "TemplateDeclaration",
]);

// The blocks of `static if`, `version`, `debug` and attributes such as
// `private { ... }` don't open a scope. What they declare belongs to the
// module or aggregate around them.
function transparent(block: SyntaxNode) {
  const parent = block.parent?.name;
  return parent == "ConditionalStatement" || parent == "AttributeSpecifier";
}

type Def = (node: SyntaxNode | null, type: string) => void;

function nameNodes(node: SyntaxNode, name: string, def: Def, type: string) {
  for (const ch of node.getChildren(name)) def(ch, type);
}

// What a declaration adds to the scope around it. Returning true stops the walk
// going inside it.
const gatherers: { [name: string]: (node: SyntaxNode, def: Def) => boolean } = {
  VariableDeclaration(node, def) {
    nameNodes(node, "VariableName", def, "variable");
    return true;
  },
  FunctionDeclaration(node, def) {
    def(node.getChild("FunctionName"), "function");
    return true;
  },
  StructDeclaration(node, def) {
    def(node.getChild("TypeName"), "class");
    return true;
  },
  ClassDeclaration(node, def) {
    def(node.getChild("TypeName"), "class");
    return true;
  },
  InterfaceDeclaration(node, def) {
    def(node.getChild("TypeName"), "interface");
    return true;
  },
  TemplateDeclaration(node, def) {
    def(node.getChild("TypeName"), "type");
    return true;
  },
  AliasDeclaration(node, def) {
    nameNodes(node, "TypeName", def, "type");
    return true;
  },
  EnumDeclaration(node, def) {
    const name = node.getChild("TypeName");
    if (name) def(name, "enum");
    nameNodes(node, "VariableName", def, "constant");
    // The members of an enum without a name are in scope on their own.
    const body = node.getChild("EnumBody");
    if (!name && body)
      for (const member of body.getChildren("EnumMember")) def(member.getChild("PropertyName"), "constant");
    return true;
  },
  ImportDeclaration(node, def) {
    for (const binding of node.getChildren("ImportBinding")) {
      def(binding.getChild("ImportAlias"), "function");
      if (!binding.getChild("ImportAlias")) def(binding.getChild("ImportedName"), "function");
    }
    nameNodes(node, "ImportAlias", def, "namespace");
    return true;
  },
  ModuleDeclaration() {
    return true;
  },
};

// The bare identifier in a parameter that has no name of its own, as in the
// `T` of `(T)` or the `x` of a lambda's `(x) => x * 2`.
function bareName(param: SyntaxNode) {
  if (param.getChild("ParameterName")) return null;
  const type = param.getChild("Type");
  const only = type?.firstChild;
  return only && only.name == "Identifier" && !only.nextSibling ? only : null;
}

function parameters(list: SyntaxNode | null, def: Def, bareType: string | null) {
  if (!list) return;
  for (const param of list.getChildren("Parameter")) {
    const name = param.getChild("ParameterName");
    if (name) def(name, "variable");
    else if (bareType) def(bareName(param), bareType);
  }
}

// The names a scope node binds itself: parameters, template parameters, loop
// variables and the variables declared in a condition.
function ownBindings(node: SyntaxNode, def: Def) {
  switch (node.name) {
    case "FunctionDeclaration":
    case "Constructor": {
      const lists = node.getChildren("ParameterList");
      if (lists.length > 1) parameters(lists[0], def, "type");
      parameters(lists[lists.length - 1], def, null);
      break;
    }
    case "StructDeclaration":
    case "ClassDeclaration":
    case "InterfaceDeclaration":
    case "TemplateDeclaration":
      parameters(node.getChild("ParameterList"), def, "type");
      break;
    case "Lambda":
      def(node.getChild("ParameterName"), "variable");
      parameters(node.getChild("ParameterList"), def, "variable");
      break;
    case "ForeachStatement":
      for (const v of node.getChildren("ForeachVariable")) def(v.getChild("VariableName"), "variable");
      break;
    case "IfStatement":
    case "WhileStatement":
    case "CatchClause":
      nameNodes(node, "VariableName", def, "variable");
      break;
  }
}

const DefinitionNodes = new Set(["VariableName", "FunctionName", "ParameterName", "TypeName"]);

const cache = new NodeWeakMap<readonly Completion[]>();

function getScope(doc: Text, node: SyntaxNode): readonly Completion[] {
  const cached = cache.get(node);
  if (cached) return cached;
  const completions: Completion[] = [];
  const seen = new Set<string>();
  const def: Def = (n, type) => {
    if (!n) return;
    const label = doc.sliceString(n.from, n.to);
    if (!label || seen.has(label)) return;
    seen.add(label);
    // The start of the declaration lets `localCompletionSource` leave out
    // local variables declared below the cursor.
    completions.push({ label, type, boost: n.from });
  };
  ownBindings(node, def);
  const walk = (parent: SyntaxNode) => {
    for (let ch = parent.firstChild; ch; ch = ch.nextSibling) {
      const gather = gatherers[ch.name];
      if (gather && gather(ch, def)) continue;
      if (!ScopeNodes.has(ch.name) || (ch.name == "Block" && transparent(ch))) walk(ch);
    }
  };
  walk(node);
  cache.set(node, completions);
  return completions;
}

/// Completes the names declared in the file that are in scope at the cursor:
/// top-level declarations, class and struct members inside their bodies,
/// parameters, template parameters, loop variables, and the local variables
/// declared above the cursor.
export const localCompletionSource: CompletionSource = (
  context: CompletionContext
): CompletionResult | null => {
  if (inIgnored(context) || afterDot(context) || inImport(context)) return null;
  const word = context.matchBefore(/\w+/);
  if (!word && !context.explicit) return null;
  const options: Completion[] = [];
  const seen = new Set<string>();
  const inner = syntaxTree(context.state).resolveInner(context.pos, -1);
  // When the word being typed is a new name, as in `int cou`, the tree already
  // holds it as a declaration, and offering it back helps nobody.
  const typingName = DefinitionNodes.has(inner.parent?.name ?? "");
  for (let pos: SyntaxNode | null = inner; pos; pos = pos.parent) {
    if (!ScopeNodes.has(pos.name)) continue;
    // In a function body a local is in scope from its declaration onwards. In
    // a module or an aggregate, order doesn't matter.
    const ordered = pos.name == "Block";
    for (const option of getScope(context.state.doc, pos)) {
      if (ordered && (option.boost ?? 0) > context.pos) continue;
      if (seen.has(option.label) || (typingName && word && option.label == word.text)) continue;
      if (onlyAtCursor(context, option.label)) continue;
      seen.add(option.label);
      options.push({ label: option.label, type: option.type });
    }
  }
  return { options, from: word ? word.from : context.pos, validFor: Identifier };
};
