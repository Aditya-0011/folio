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

const FENCE = /^ {0,3}(```|~~~)[^\n]*\n[\s\S]*?(?:\n {0,3}\1[^\n]*|$)/gm;
const HEADING = /^ {0,3}#{1,6}(?:\s|$)/;
const RULE = /^ {0,3}(?:(?:[-*_] *){3,}|=+ *)$/;
const TABLE_DELIMITER = /^ {0,3}\|?(?: *:?-+:? *\|)+ *:?-*:? *\|?$/;
const LINK_OR_URL =
  /!?\[[^\]\n]*\]\([^)\n]*\)|!?\[[^\]\n]*\]\[[^\]\n]*\]|<[^>\s]+>|https?:\/\/\S+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;

function proseLines(block: string) {
  const lines = block.split("\n");
  const kept: string[] = [];
  for (const line of lines) {
    if (RULE.test(line)) {
      if (kept.length > 0 && /^ {0,3}(?:=+|-+) *$/.test(line)) kept.pop();
      continue;
    }
    if (HEADING.test(line)) continue;
    kept.push(line);
  }
  return kept.join("\n").trim();
}

function isLinkList(block: string) {
  const links = block.match(LINK_OR_URL);
  if (!links) return false;
  const rest = block.replace(LINK_OR_URL, " ").replace(/[|·•,/\\\-–—:]/g, " ");
  return rest.trim().split(/\s+/).filter(Boolean).length < 2;
}

function proseText(markdown: string) {
  return markdown
    .replace(/\r\n?/g, "\n")
    .replace(FENCE, "\n")
    .split(/\n\s*\n/)
    .map(proseLines)
    .filter(
      (block) =>
        block &&
        !block.split("\n").some((line) => TABLE_DELIMITER.test(line)) &&
        !isLinkList(block),
    )
    .map(markdownToPlainText)
    .filter(Boolean)
    .join(" ");
}

export function noteDescription(markdown: string, title: string) {
  const text =
    proseText(markdown) ||
    markdownToPlainText(withoutLeadingTitle(markdown, title));
  return text ? truncate(text, MAX_LENGTH) : DEFAULT_DESCRIPTION;
}
