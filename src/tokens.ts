import { ExternalTokenizer, InputStream } from "@lezer/lr";
import { NestingComment, TokenString, DelimitedString, NotIs, NotIn, AsmBody } from "./syntax.grammar.terms";

const Plus = 43,
  Slash = 47,
  Quote = 34,
  BraceL = 123,
  BraceR = 125,
  LowerQ = 113,
  Newline = 10;

// Reading the character through a function stops TypeScript from narrowing it
// after the first comparison, since `advance` changes it.
const next = (input: InputStream): number => input.next;

/// `/+ ... +/` comments, which nest: `/+ a /+ b +/ c +/` is one comment.
export const nestingComment = new ExternalTokenizer((input) => {
  if (next(input) != Slash || input.peek(1) != Plus) return;
  input.advance(2);
  let depth = 1;
  while (next(input) >= 0) {
    const ch: number = next(input);
    if (ch == Slash && input.peek(1) == Plus) {
      depth++;
      input.advance(2);
    } else if (ch == Plus && input.peek(1) == Slash) {
      depth--;
      input.advance(2);
      if (depth == 0) break;
    } else {
      input.advance();
    }
  }
  input.acceptToken(NestingComment);
});

const closers: { [open: number]: number } = { 40: 41, 91: 93, 60: 62, 123: 125 };

function isIdentChar(ch: number) {
  return (ch >= 48 && ch <= 57) || (ch >= 65 && ch <= 90) || (ch >= 97 && ch <= 122) || ch == 95;
}

function postfix(input: InputStream) {
  if (next(input) == 99 || next(input) == 119 || next(input) == 100) input.advance();
}

/// `q{ tokens }` and the delimited strings `q"(...)"`, `q"[...]"`, `q"/.../"`
/// and `q"EOS ... EOS"`.
export const tokenString = new ExternalTokenizer((input) => {
  if (next(input) != LowerQ) return;
  const after = input.peek(1);
  if (after == BraceL) {
    input.advance(2);
    let depth = 1;
    while (next(input) >= 0) {
      const ch: number = next(input);
      if (ch == BraceL) depth++;
      else if (ch == BraceR && --depth == 0) {
        input.advance();
        break;
      }
      input.advance();
    }
    postfix(input);
    input.acceptToken(TokenString);
    return;
  }
  if (after != Quote) return;
  input.advance(2);
  const open = next(input);
  if (open < 0) return;
  const close = closers[open];
  if (close) {
    input.advance();
    let depth = 1;
    while (next(input) >= 0) {
      if (next(input) == open) depth++;
      else if (next(input) == close && --depth == 0) break;
      input.advance();
    }
    input.advance();
    if (next(input) == Quote) input.advance();
  } else if (isIdentChar(open)) {
    // A heredoc: the identifier, a new line, the text, and the identifier
    // again at the start of a line.
    let id = "";
    while (isIdentChar(next(input))) {
      id += String.fromCharCode(next(input));
      input.advance();
    }
    while (next(input) >= 0 && next(input) != Newline) input.advance();
    let lineStart = true;
    while (next(input) >= 0) {
      if (lineStart) {
        let i = 0;
        while (i < id.length && input.peek(i) == id.charCodeAt(i)) i++;
        if (i == id.length && input.peek(i) == Quote) {
          input.advance(i + 1);
          break;
        }
      }
      lineStart = next(input) == Newline;
      input.advance();
    }
  } else {
    input.advance();
    while (next(input) >= 0 && next(input) != open) input.advance();
    input.advance();
    if (next(input) == Quote) input.advance();
  }
  postfix(input);
  input.acceptToken(DelimitedString);
});

const Bang = 33,
  LowerI = 105,
  LowerN = 110,
  LowerS = 115;

/// `!is` and `!in`, when no letter or digit follows them.
export const notOperator = new ExternalTokenizer((input) => {
  if (next(input) != Bang || input.peek(1) != LowerI) return;
  const third = input.peek(2);
  if ((third != LowerS && third != LowerN) || isIdentChar(input.peek(3))) return;
  input.advance(3);
  input.acceptToken(third == LowerS ? NotIs : NotIn);
});

/// The body of an `asm` block, which holds assembly code and not D.
export const asmBody = new ExternalTokenizer((input, stack) => {
  if (next(input) != BraceL || !stack.canShift(AsmBody)) return;
  let depth = 0;
  while (next(input) >= 0) {
    const ch = next(input);
    input.advance();
    if (ch == BraceL) depth++;
    else if (ch == BraceR && --depth == 0) break;
  }
  input.acceptToken(AsmBody);
});
