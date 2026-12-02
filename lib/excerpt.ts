export const DEFAULT_DESCRIPTION = "A note shared with Folio";

const MAX_LENGTH = 160;

export function markdownToPlainText(markdown: string) {
  return markdown
    .replace(/\r\n?/g, "\n")
    .replace(/^(```|~~~)[^\n]*\n[\s\S]*?(?:\n\1[^\n]*|$)/gm, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<\/?[a-zA-Z][^>]*>/g, " ")
    .replace(/^ {0,3}\[[^\]\n]+\]:\s*\S+.*$/gm, " ")
    .replace(/\[\^[^\]\n]+\]/g, "")
    .replace(/!\[([^\]\n]*)\]\([^)\n]*\)/g, " ")
    .replace(/!\[([^\]\n]*)\]\[[^\]\n]*\]/g, " ")
    .replace(/\[([^\]\n]*)\]\([^)\n]*\)/g, "$1")
    .replace(/\[([^\]\n]*)\]\[[^\]\n]*\]/g, "$1")
    .replace(/<((?:https?|mailto):[^>\s]+)>/g, "$1")
    .replace(/^ {0,3}(?:[-*_] *){3,}$/gm, " ")
    .replace(/^ {0,3}\|?(?: *:?-+:? *\|)+ *:?-*:? *\|?$/gm, " ")
    .replace(/^ {0,3}#{1,6}\s+/gm, "")
    .replace(/\s+#+\s*$/gm, "")
    .replace(/^ {0,3}(?:>\s?)+/gm, "")
    .replace(/^\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/gm, "")
    .replace(/\|/g, " ")
    .replace(/(`+)([^`]*?)\1/g, "$2")
    .replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, "$1")
    .replace(
      /(^|[^\p{L}\p{N}_])__(?=\S)([\s\S]*?\S)__(?![\p{L}\p{N}_])/gu,
      "$1$2",
    )
    .replace(/\*(?=\S)([\s\S]*?\S)\*/g, "$1")
    .replace(
      /(^|[^\p{L}\p{N}_])_(?=\S)([\s\S]*?\S)_(?![\p{L}\p{N}_])/gu,
      "$1$2",
    )
    .replace(/~~(?=\S)([\s\S]*?\S)~~/g, "$1")
    .replace(/\\([\\`*_{}[\]()#+\-.!|~>])/g, "$1")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function withoutLeadingTitle(markdown: string, title: string) {
  const match = /^\s*#\s+(.+?)\s*#*\s*(?:\n|$)/.exec(markdown);
  if (match && markdownToPlainText(match[1]) === title.trim()) {
    return markdown.slice(match[0].length);
  }
  return markdown;
}

export function truncate(text: string, maxLength: number) {
  if (text.length <= maxLength) return text;
  const slice = text.slice(0, maxLength - 1);
  const lastSpace = slice.lastIndexOf(" ");
  const cut = lastSpace > maxLength * 0.6 ? slice.slice(0, lastSpace) : slice;
  return `${cut.replace(/[\s.,;:!?\-–—]+$/, "")}…`;
}

export function noteDescription(markdown: string, title: string) {
  const text = markdownToPlainText(withoutLeadingTitle(markdown, title));
  return text ? truncate(text, MAX_LENGTH) : DEFAULT_DESCRIPTION;
}
