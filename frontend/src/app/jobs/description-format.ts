// Turns a stored description into blocks (paragraphs, lists, headings).

import { BULLET, MARKDOWN_HEADING, descriptionLines } from './description-lines';
import { isKnownHeading } from './known-headings';

export interface Span {
  text: string;
  isBold: boolean;
  /** Only http and https links. */
  href: string | null;
}

export type DescriptionBlock<S = Span> =
  | { kind: 'heading'; level: number; spans: S[] }
  | { kind: 'subheading'; spans: S[] }
  | { kind: 'paragraph'; spans: S[] }
  | { kind: 'list'; items: S[][] };

const BOLD_ONLY = /^\*{2,3}([^*]+?)\*{2,3}\s*:?$/;
const END_PUNCTUATION = /[.,;!?:]$/;
const OPENING_QUOTE = /^[„"“‚'»]/;
const INLINE = /\[([^\]]*)\]\(([^)\s]*)\)|\*{2,3}([^*\s](?:[^*\n]*[^*\s])?)\*{2,3}/g;

const MAX_BOLD_ONLY = 90;
const MAX_CAPS = 80;
const MAX_COLON = 70;
const MAX_BARE = 60;
const MAX_JOB_TITLE = 80;
/** Shorter text below a short line can be the next line of an address. */
const MIN_TEXT_BELOW = 80;

// A web or mail address, or a phone number
const CONTACT = /https?:|www\.|@|\]\(|^[^\p{L}]*$/iu;
const JOB_TITLE = /^\p{Lu}.*\((?:[mwdfxgi]\s?\/\s?){1,3}[mwdfxgi]\)$/u;
/** "**✓** Text" in a list that already has bullets */
const CHECK_MARK = /^\**[✓✔]\**\s*/;

function isCapsLine(line: string): boolean {
  if (line.length > MAX_CAPS || OPENING_QUOTE.test(line) || line.startsWith('#')) return false;
  const letters = [...line].filter((char) => char.toLowerCase() !== char.toUpperCase());
  const upper = letters.filter((char) => char === char.toUpperCase());
  return letters.length >= 4 && upper.length / letters.length > 0.85;
}

/** Bold, links, and what is left of a broken `**` dropped. */
function parseSpans(text: string): Span[] {
  const spans: Span[] = [];
  const addText = (value: string, isBold: boolean, href: string | null) => {
    const clean = value.replace(/\*{2,}/g, '').replace(/ {2,}/g, ' ');
    if (clean) spans.push({ text: clean, isBold, href });
  };
  let last = 0;
  for (const match of text.matchAll(INLINE)) {
    addText(text.slice(last, match.index), false, null);
    if (match[3] !== undefined) {
      addText(match[3], true, null);
    } else {
      const isWebLink = /^https?:\/\//i.test(match[2]);
      addText(match[1].trim() || match[2], false, isWebLink ? match[2] : null);
    }
    last = match.index + match[0].length;
  }
  addText(text.slice(last), false, null);
  return spans;
}

function withoutColon(text: string): string {
  return text.trim().replace(/\s*:$/, '');
}

/** The text without `**`, which says nothing about a line that is only partly bold. */
function withoutBold(text: string): string {
  return text.replace(/\*{2,}/g, '').trim();
}

function isSentenceEnd(line: string): boolean {
  return /[.!?]$/.test(line);
}

/** A short line without any mark, told by its words or by what stands around it. */
function isBareHeading(line: string, previous: string, next: string | undefined): boolean {
  const text = withoutBold(line);
  if (isKnownHeading(withoutColon(text))) return true;
  if (text.length <= MAX_JOB_TITLE && JOB_TITLE.test(text) && !text.includes('. ')) return true;
  if (next === undefined || text.length > MAX_BARE || line.startsWith('#')) return false;

  const isQuestion = /^\p{Lu}[^.!?:]*\?$/u.test(text);
  if (END_PUNCTUATION.test(text) && !isQuestion) return false;
  const isStart = previous === '';
  if (BULLET.test(next)) return isStart || isSentenceEnd(previous) || BULLET.test(previous);
  if (!isStart || !/^[\p{Lu}\d]/u.test(text)) return false;
  if (isQuestion) return true;
  return next.length >= MIN_TEXT_BELOW && /^[\p{Lu}*„"]/u.test(next) && !/: /.test(text);
}

function isSubheading(line: string, previous: string, next: string | undefined): boolean {
  if (CONTACT.test(line)) return false;
  return (
    (line.length <= MAX_BOLD_ONLY && BOLD_ONLY.test(line)) ||
    isCapsLine(line) ||
    (line.length <= MAX_COLON && line.endsWith(':') && !line.includes('. ')) ||
    isBareHeading(line, previous, next)
  );
}

export function parseDescription(description: string): DescriptionBlock[] {
  const lines = descriptionLines(description);
  const blocks: DescriptionBlock[] = [];
  let paragraph: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length > 0) {
      blocks.push({ kind: 'paragraph', spans: parseSpans(paragraph.join('\n')) });
      paragraph = [];
    }
  };

  lines.forEach((line, index) => {
    if (!line) {
      flushParagraph();
      return;
    }

    const heading = MARKDOWN_HEADING.exec(line);
    if (heading) {
      flushParagraph();
      const text = withoutColon(withoutBold(heading[2]));
      blocks.push({ kind: 'heading', level: heading[1].length, spans: parseSpans(text) });
      return;
    }

    const bullet = BULLET.exec(line);
    if (bullet) {
      flushParagraph();
      const item = parseSpans(bullet[1].trim().replace(CHECK_MARK, ''));
      const previous = blocks[blocks.length - 1];
      if (previous?.kind === 'list') previous.items.push(item);
      else blocks.push({ kind: 'list', items: [item] });
      return;
    }

    const next = lines.slice(index + 1).find((other) => other !== '');
    if (isSubheading(line, lines[index - 1] ?? '', next)) {
      flushParagraph();
      blocks.push({ kind: 'subheading', spans: parseSpans(withoutColon(withoutBold(line))) });
      return;
    }

    paragraph.push(line);
  });
  flushParagraph();

  return blocks.filter((block) => block.kind === 'list' || block.spans.length > 0);
}
