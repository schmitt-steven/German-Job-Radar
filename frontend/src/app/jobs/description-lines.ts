// Cleans a stored description and gives back the line breaks its source lost.

import { breakAtKnownHeadings, splitHeadingLabel } from './known-headings';

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

export const MARKDOWN_HEADING = /^(#{1,6})\s+(\S.*)$/;
/** Dashes and stars need a space after them, the other marks are never part of a word. */
export const BULLET = /^\s*(?:[-*–]\s+|[•·✓✔▪►➤]\s*)(\S.*)$/;

const ONLY_MARKS = /^(?:[-*–•·✓✔▪►➤_]+|#{1,6})$/;
const EMPTY_LINK = /\[\s*\]\((https?:\/\/[^)\s]*)\)/g;
const ITALIC = /(?<![\p{L}\p{N}_/\\])_([^_\s](?:[^_\n]*[^_\s])?)_(?![\p{L}\p{N}_/])/gu;

// "…im Büro.Je nach Einsatzgebiet", but not "z.B.", "Node.js" or "Microsoft.Net"
const GLUED_SENTENCE = /(?<=(?:^|[\s(])[\p{L}-]*\p{Ll}{2}[.!?])(?=(?!Net\b)\p{Lu}\p{Ll}*\s)/gu;
// "Über unsWir sind…". Only these words, or "JavaScript Entwickler" would be cut too
const GLUED_HEADING =
  /^([^.,:;!?]{3,40}[\p{Ll}[\])])(?=(?:Wir|Du|Sie|Unsere?|Als|Bei|Mit|Gestalte|Werde|Worauf)\s)/u;
const INLINE_BULLET = /\s*([•·✓✔▪►➤])\s+/g;

const MIN_TEXT_AFTER_HEADING = 80;
const MIN_TEXT_WITHOUT_BREAKS = 500;
const MAX_MARKDOWN_HEADING = 120;

// A paragraph that ends in one of these goes on after the blank line.
const OPEN_END =
  /\s(?:im|in|und|oder|mit|der|die|das|den|dem|des|von|vom|zur|zum|für|als|sowie|auf|bei|an|einer?|einem|einen)$/;
const MIN_CONTINUATION = 40;

function decode(text: string): string {
  return text
    .replace(/&#x([0-9a-f]+);|&#(\d+);|&([a-z]+);/gi, (entity, hex, decimal, name) => {
      if (name) return NAMED_ENTITIES[name.toLowerCase()] ?? entity;
      const code = hex ? parseInt(hex, 16) : parseInt(decimal, 10);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : entity;
    })
    .replace(/\r/g, '')
    .replace(/[\u200b\u2060\ufeff]/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/<>/g, '')
    .replace(EMPTY_LINK, '\n\n[$1]($1)\n\n')
    .replace(ITALIC, '$1')
    .replace(/\\([\\`*_{}[\]()#+\-.!>~|])/g, '$1');
}

/** Some sources mark a whole paragraph as a heading. Its first sentence stays one if it is short. */
function splitMarkdownHeading(marks: string, text: string): string[] {
  const spaced = text.trim().replace(GLUED_SENTENCE, ' ');
  if (spaced.length <= MAX_MARKDOWN_HEADING) return [`${marks} ${spaced}`];
  const firstSentence = /^.{3,80}?\p{Ll}{2}[.!?](?=\s+\p{Lu})/u.exec(spaced)?.[0];
  return firstSentence
    ? [`${marks} ${firstSentence}`, '', spaced.slice(firstSentence.length).trim()]
    : ['', spaced, ''];
}

/** "Du arbeitest an: · Java· Kafka" as a text and one line per bullet. */
function splitInlineBullets(line: string): string[] {
  const marks = [...line.matchAll(INLINE_BULLET)];
  const [first] = marks;
  if (marks.length < 2) return [line];
  const intro = line.slice(0, first.index).trim();
  // "Berlin · Vollzeit · 40 Stunden" is a row of facts, not a list
  if (intro && !/[:.!?]$/.test(intro)) return [line];
  const items = line
    .slice(first.index)
    .split(new RegExp(`\\s*${first[1]}\\s+`))
    .filter((item) => item.trim());
  return [intro, ...items.map((item) => `${first[1]} ${item.trim()}`)];
}

function splitLine(line: string): string[] {
  const text = line.trim();
  if (ONLY_MARKS.test(text)) return [''];
  const heading = MARKDOWN_HEADING.exec(text);
  if (heading) return splitMarkdownHeading(heading[1], heading[2]);
  if (BULLET.test(line)) return [line];

  let broken = text.replace(GLUED_SENTENCE, '\n\n');
  if (text.length >= MIN_TEXT_AFTER_HEADING) {
    broken = broken.replace(GLUED_HEADING, '\n\n$1\n\n');
    const label = splitHeadingLabel(broken);
    if (label && label[1].length >= MIN_TEXT_AFTER_HEADING) broken = label.join('\n\n');
  }
  if (text.length >= MIN_TEXT_WITHOUT_BREAKS) broken = breakAtKnownHeadings(broken);
  return broken.split('\n').flatMap((part) => splitInlineBullets(part.trim()));
}

/** Joins a sentence that a blank line cut in two. */
function joinCutSentences(lines: string[]): string[] {
  const joined: string[] = [];
  for (const line of lines) {
    const previous = joined.at(-2) ?? '';
    const isCut =
      joined.at(-1) === '' &&
      line.length >= MIN_CONTINUATION &&
      previous.length >= MIN_CONTINUATION &&
      [previous, line].every((part) => !MARKDOWN_HEADING.test(part) && !BULLET.test(part)) &&
      (OPEN_END.test(previous) || (/^\p{Ll}/u.test(line) && /[\p{L},]$/u.test(previous)));
    if (isCut) joined.splice(-2, 2, `${previous} ${line}`);
    // One blank line says as much as many
    else if (line !== '' || joined.at(-1) !== '') joined.push(line);
  }
  return joined;
}

export function descriptionLines(description: string): string[] {
  const lines = decode(description).split('\n').flatMap(splitLine);
  return joinCutSentences(lines.map((line) => line.trim()));
}
