import { parser } from "./syntax.grammar";
import { LRLanguage, LanguageSupport } from "@codemirror/language";

export const dLanguage = LRLanguage.define({
  name: "d",
  parser,
  languageData: { commentTokens: { line: "//", block: { open: "/*", close: "*/" } } },
});

export function d() {
  return new LanguageSupport(dLanguage);
}
