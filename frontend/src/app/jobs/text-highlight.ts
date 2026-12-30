// Marks what a chip of the overview stands for in the job title and the description.

import { DescriptionBlock, Span } from './description-format';

export type Tone = 'conflict' | 'match' | 'neutral';

export interface Highlight {
  /** The label of its chip, tells two facts from the same sentence apart. */
  label: string;
  tone: Tone;
  /** A sentence is marked once, a word at every mention. */
  kind: 'sentence' | 'word';
  text: string;
}

export interface TextPart {
  text: string;
  mark: Mark | null;
}

/** A match that runs across bold text or links has one mark per span. */
export interface Mark {
  tone: Tone;
  isStart: boolean;
  isEnd: boolean;
}

export interface MarkedSpan extends Span {
  parts: TextPart[];
}

export interface HighlightedText {
  title: TextPart[];
  blocks: DescriptionBlock<MarkedSpan>[];
  isFound: boolean;
}

interface Range {
  start: number;
  end: number;
}

/** The backend's rule, see WordMatcher.java. */
const WORD_CHAR = '[\\p{L}\\p{Nd}+#]';

export function highlightText(
  title: string,
  blocks: DescriptionBlock[],
  highlight: Highlight | null,
): HighlightedText {
  let isFound = false;
  const mark = (spans: Span[], isTitle = false): MarkedSpan[] => {
    const text = spans.map((span) => span.text).join('');
    const ranges = highlight ? findRanges(text, highlight, isFound, isTitle) : [];
    isFound ||= ranges.length > 0;
    return splitSpans(spans, ranges, highlight?.tone ?? 'neutral');
  };

  const titleSpans = mark([{ text: title, isBold: false, href: null }], true);
  const markedBlocks = blocks.map((block) =>
    block.kind === 'list'
      ? { ...block, items: block.items.map((item) => mark(item)) }
      : { ...block, spans: mark(block.spans) },
  );
  return { title: titleSpans[0].parts, blocks: markedBlocks, isFound };
}

function findRanges(
  text: string,
  highlight: Highlight,
  isAlreadyFound: boolean,
  isTitle: boolean,
): Range[] {
  if (highlight.kind === 'word') {
    return toRanges(text.matchAll(wordPattern(highlight.text)));
  }
  const pattern = sentencePattern(highlight.text);
  const match = pattern && !isAlreadyFound ? pattern.exec(text) : null;
  // Only the whole title is a sentence, a short bullet may also be a part of it.
  const isSentence = match && (!isTitle || match[0].trim() === text.trim());
  return isSentence ? toRanges([match]) : [];
}

function toRanges(matches: Iterable<RegExpExecArray>): Range[] {
  return [...matches].map((match) => ({
    start: match.index,
    end: match.index + match[0].length,
  }));
}

/** Null for an empty sentence. A long one is stored cut, with "…" at the cut ends (Evidence.java). */
function sentencePattern(sentence: string): RegExp | null {
  const words = splitWords(sentence.replace(/^… /, '').replace(/ …$/, ''));
  return words.length > 0 ? new RegExp(words.join('\\s+'), 'u') : null;
}

function wordPattern(phrase: string): RegExp {
  const words = splitWords(phrase).join('[\\s-]+');
  return new RegExp(`(?<!${WORD_CHAR})${words}(?!${WORD_CHAR})`, 'giu');
}

function splitWords(text: string): string[] {
  return text
    .split(/\s+/)
    .filter((word) => word !== '')
    .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
}

function splitSpans(spans: Span[], ranges: Range[], tone: Tone): MarkedSpan[] {
  let spanEnd = 0;
  return spans.map((span) => {
    const spanStart = spanEnd;
    spanEnd += span.text.length;
    const textBetween = (start: number, end: number) =>
      span.text.slice(start - spanStart, end - spanStart);

    const parts: TextPart[] = [];
    let position = spanStart;
    for (const range of ranges) {
      const start = Math.max(range.start, spanStart);
      const end = Math.min(range.end, spanEnd);
      if (start >= end) continue;
      if (start > position) parts.push({ text: textBetween(position, start), mark: null });
      const mark = { tone, isStart: start === range.start, isEnd: end === range.end };
      parts.push({ text: textBetween(start, end), mark });
      position = end;
    }
    if (position < spanEnd) parts.push({ text: textBetween(position, spanEnd), mark: null });
    return { ...span, parts };
  });
}
