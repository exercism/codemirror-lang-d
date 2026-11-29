# D language support for CodeMirror

![NPM Version](https://img.shields.io/npm/v/@exercism/codemirror-lang-d)

This package gives the CodeMirror 6 editor a Lezer grammar for D, with highlighting, indentation, folding and autocompletion.
Exercism uses it in the in-browser editor for the D track.

⚠️ Keep the versions of these dependencies as they are, so that the package works on the Exercism website:

```json
"@codemirror/language": "^6.10.1",
"@lezer/highlight": "^1.2.0",
"@lezer/lr": "^1.4.0"
```

## Install

- NPM: `npm install @exercism/codemirror-lang-d`
- Yarn: `yarn add @exercism/codemirror-lang-d`
- Bun: `bun add @exercism/codemirror-lang-d`

## Usage

```js
import { EditorView, basicSetup } from "codemirror";
import { d } from "@exercism/codemirror-lang-d";

new EditorView({
  extensions: [basicSetup, d()],
  parent: document.body,
});
```

## What it does

- It highlights keywords, strings, numbers, comments, declarations, function calls, types, attributes such as `@safe`, and operators.
- It indents the lines inside blocks, and puts `case` labels one step into a `switch` and their statements two steps in.
- It folds blocks, aggregates, enums, array literals and comments. A function, struct or class also folds from its first line, because D code usually puts the opening brace on a line of its own.
- Its autocompletion offers:
  - keywords, the built-in types such as `string` and `size_t`, and snippets for a module, an import, a function, a struct, a class, an enum, `if` and `if`/`else`, `foreach`, `for`, `while`, `switch`, `unittest` and `main`.
  - the commonly used functions from Phobos (D's standard library), such as `writeln`, `map`, `iota`, `strip` and `to`. `src/phobos.ts` lists them by module.
  - after a dot, the properties every value has (such as `length` and `dup`), the Phobos functions (because uniform call syntax lets `xs.sort` call `sort(xs)`), and the fields, methods and enum members declared in the file.
  - module names in an `import`, and after `import std.algorithm :` the names that module offers.
  - the names declared in the file that are in scope at the cursor: top-level declarations, the members of a class inside its methods, parameters and template parameters, loop variables, lambda parameters, and local variables declared above the cursor.
- Autocompletion is switched off inside strings and comments.

## How the grammar reads types

D can't tell a type from an expression by looking at one token. `a[i] = 3;` assigns to an element, but `int[] a;` declares an array.
So the grammar reads types with the same forms as expressions, such as `Foo!int`, `std.stdio.File` and `string[]`.
If a name follows one of these forms, the form is a type. If an operator or `;` follows it, it is an expression.
A few cases stay ambiguous until later in the line, such as `int* p;` against `a * b;`, and `(x) => x` against `(x)`. The parser tries both readings there and keeps the one that works.

The external tokenizers in `src/tokens.ts` read the parts of D that token rules can't: nested `/+ +/` comments, `q{...}` and `q"(...)"` strings, the bodies of `asm` blocks, and `!is` and `!in` (which `!isDigit` must not match).

## Prerequisites

- [Bun](https://bun.sh/)

## Setup

Run `bun install` to install all dependencies.

## Developing

To help with development, run `bun run dev`.
This starts a [Vite](https://vite.dev/) dev server (usually at http://localhost:5173/) that renders `index.html` with a sample of D code.
Any change to the grammar refreshes the page.

## Testing

Run `bun run test`. It builds the package and then runs the tests in `test/`:

- `grammar.test.ts` checks the trees for the cases in `test/cases`.
- `completion.test.ts` checks which completions appear at a given position.
- `editor.test.ts` checks highlighting, indentation and folding.

## Building

Run `bun run prepare` to build the package into `dist/`.
`bun install` runs the same command, so a fresh install also builds the package.

## Publishing

To publish a new version, set `version` in `package.json` and commit it.
Then push a tag made of `v` followed by that version, for example `v1.0.0`.
The tag starts the Publish workflow, which builds and tests the package and publishes it to npm.
If the tag differs from `version`, the workflow stops before it publishes.

## Resources

- [CodeMirror](https://codemirror.net/docs/)
- [Lezer](https://lezer.codemirror.net/docs/guide/)
- [The D grammar](https://dlang.org/spec/grammar.html)
