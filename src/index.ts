import { parser } from "./syntax.grammar";
import {
  LRLanguage,
  LanguageSupport,
  TreeIndentContext,
  continuedIndent,
  delimitedIndent,
  flatIndent,
  foldInside,
  foldNodeProp,
  indentNodeProp,
} from "@codemirror/language";
import { styleTags, tags as t } from "@lezer/highlight";
import { EditorState } from "@codemirror/state";
import { SyntaxNode } from "@lezer/common";
import {
  dCompletion,
  importCompletionSource,
  localCompletionSource,
  memberCompletionSource,
  snippets,
} from "./complete";

// Inside a `switch`, the `case` and `default` labels sit one step in, and the
// statements under them two steps in.
function switchBody(context: TreeIndentContext) {
  const after = context.textAfter;
  if (/^\s*\}/.test(after)) return context.baseIndent;
  if (/^\s*(case|default)\b/.test(after)) return context.baseIndent + context.unit;
  return context.baseIndent + 2 * context.unit;
}

// D code usually puts the opening brace on a line of its own, so a
// declaration also folds from its first line, which names what was folded.
function foldDeclaration(node: SyntaxNode, state: EditorState) {
  const line = state.doc.lineAt(node.from);
  return node.to > line.to ? { from: line.to, to: node.to } : null;
}

const blockIndent = delimitedIndent({ closing: "}" });

export const dLanguage = LRLanguage.define({
  name: "d",
  parser: parser.configure({
    props: [
      indentNodeProp.add({
        Block: (context) =>
          context.node.parent?.name == "SwitchStatement" ? switchBody(context) : blockIndent(context),
        "AggregateBody EnumBody StructInitializer": blockIndent,
        "ArgumentList ParameterList": delimitedIndent({ closing: ")" }),
        "ArrayLiteral IndexExpression": delimitedIndent({ closing: "]" }),
        "IfStatement ConditionalStatement": continuedIndent({ except: /^\s*({|else\b)/ }),
        TryStatement: continuedIndent({ except: /^\s*({|catch\b|finally\b)/ }),
        "LabeledStatement CaseLabel DefaultLabel": flatIndent,
        "BlockComment NestingComment TokenString DelimitedString String": () => null,
        Statement: continuedIndent({ except: /^\s*{/ }),
      }),
      foldNodeProp.add({
        "FunctionDeclaration Constructor Destructor StructDeclaration ClassDeclaration InterfaceDeclaration EnumDeclaration UnitTest":
          foldDeclaration,
        "Block AggregateBody EnumBody ArrayLiteral StructInitializer ArgumentList ParameterList": foldInside,
        "BlockComment NestingComment"(tree) {
          return { from: tree.from + 2, to: tree.to - 2 };
        },
      }),
      styleTags({
        "module import": t.moduleKeyword,
        "if else while do for foreach foreach_reverse switch case default break continue return goto try catch finally throw with asm":
          t.controlKeyword,
        "struct class interface union enum alias template mixin function delegate unittest invariant version debug body":
          t.definitionKeyword,
        "public private protected package export static const immutable shared inout auto scope ref final override abstract pure nothrow deprecated synchronized __gshared lazy extern align in out":
          t.modifier,
        "is new cast typeof typeid assert __traits __parameters": t.operatorKeyword,
        "this super": t.self,
        null: t.null,
        "true false": t.bool,
        "PrimitiveType/...": t.standard(t.typeName),
        "SpecialKeyword/...": t.special(t.variableName),
        Number: t.number,
        "String TokenString DelimitedString": t.string,
        Character: t.character,
        LineComment: t.lineComment,
        "BlockComment NestingComment": t.blockComment,
        AsmBody: t.special(t.string),
        "ModulePath/Identifier ImportAlias/Identifier": t.namespace,
        "ImportedName/Identifier": t.variableName,
        "FunctionName/Identifier": t.function(t.definition(t.variableName)),
        "VariableName/Identifier ParameterName/Identifier": t.definition(t.variableName),
        "Lambda/ParameterList/Parameter/Type/Identifier": t.definition(t.variableName),
        "TypeName/Identifier": t.definition(t.typeName),
        "Type/Identifier Type/IndexExpression/Identifier Type/TemplateInstance/Identifier": t.typeName,
        "Type/MemberExpression/PropertyName/Identifier": t.typeName,
        "PropertyName/Identifier": t.propertyName,
        "CallExpression/Identifier CallExpression/TemplateInstance/Identifier": t.function(t.variableName),
        "CallExpression/MemberExpression/PropertyName/Identifier": t.function(t.propertyName),
        "CallExpression/TemplateInstance/MemberExpression/PropertyName/Identifier": t.function(t.propertyName),
        Identifier: t.variableName,
        "AttributeName/Identifier": t.meta,
        "AtAttribute/@": t.meta,
        "Label/Identifier": t.labelName,
        "Dollar/...": t.special(t.variableName),
        ArithOp: t.arithmeticOperator,
        LogicOp: t.logicOperator,
        BitOp: t.bitwiseOperator,
        "CompareOp NotIs NotIn": t.compareOperator,
        UpdateOp: t.updateOperator,
        "=": t.definitionOperator,
        "=>": t.function(t.punctuation),
        '"*" "&" "~" "!" "++" "--"': t.operator,
        '".." "..."': t.punctuation,
        ".": t.derefOperator,
        ", ;": t.separator,
        "( )": t.paren,
        "[ ]": t.squareBracket,
        "{ }": t.brace,
      }),
    ],
  }),
  languageData: {
    commentTokens: { line: "//", block: { open: "/*", close: "*/" } },
    closeBrackets: { brackets: ["(", "[", "{", '"', "'", "`"] },
    indentOnInput: /^\s*(?:case |default:|\{|\})$/,
  },
});

/// D language support, with completion for keywords, common Phobos
/// functions, snippets and the names declared in the file.
export function d() {
  return new LanguageSupport(dLanguage, [
    dLanguage.data.of({ autocomplete: dCompletion }),
    dLanguage.data.of({ autocomplete: localCompletionSource }),
    dLanguage.data.of({ autocomplete: memberCompletionSource }),
    dLanguage.data.of({ autocomplete: importCompletionSource }),
  ]);
}

export {
  parser,
  snippets,
  dCompletion,
  localCompletionSource,
  memberCompletionSource,
  importCompletionSource,
};
