// Section headings that job postings use again and again, in German and English.

const YOUR = '(?:[Dd]eine?|[Ii]hre?|[Uu]nsere?|[Ee]ure?|[Yy]our|[Oo]ur)';
const YOU = '(?:[Dd]u|[Ss]ie|[Ii]hr)';
const TO_YOU = '(?:[Dd]ir|[Dd]ich|[Ii]hnen|[Ss]ie|[Ee]uch)';

const TOPIC =
  '(?:Aufgaben(?:gebiet|bereich|feld)?|Hauptaufgaben|Kernaufgaben|Tätigkeiten|Verantwortung(?:sbereich)?' +
  '|Rolle|Mission|Profil|Stärken|Skills|Skillset|Qualifikation(?:en)?|Voraussetzungen|Anforderungen' +
  '|Vorteile|Benefits|Leistungen|Angebot|Team|Kontakt|Ansprechpartner(?:in|:in)?' +
  '|[Tt]asks|[Rr]esponsibilities|[Pp]rofile|[Bb]enefits|[Rr]ole|[Mm]ission)';

// Clear enough to be found inside a text that lost its line breaks.
const PHRASES = [
  `${YOUR} (?:neuen? |zukünftige[ns]? |weiteren |wichtigsten )?${TOPIC}(?: bei uns| im Überblick)?`,
  `(?:[Dd]as|[Ww]as) (?:bringst [Dd]u|bringen [Ss]ie)(?: bei uns)? mit`,
  `[Ww]as (?:[Dd]u mitbringst|[Ss]ie mitbringen|[Dd]u mitbringen solltest|[Ss]ie mitbringen sollten)`,
  `[Dd]as (?:solltest [Dd]u|sollten [Ss]ie) mitbringen`,
  `(?:[Dd]as|[Ww]as) (?:bieten wir|wir) ${TO_YOU}(?: bieten)?`,
  `[Ww]as wir bieten`,
  `(?:[Dd]as|[Ww]as) erwartet ${TO_YOU}(?: bei uns)?`,
  `[Ww]as ${TO_YOU}(?: bei uns)? erwartet`,
  `(?:[Dd]as|[Ww]as) (?:erwarten wir|wir) von ${TO_YOU}(?: erwarten)?`,
  `[Dd]as zeichnet ${TO_YOU} aus`,
  `[Ww]as ${YOU} (?:bei uns )?(?:machst|machen|tust|tun)`,
  `[Üü]ber uns`,
  `[Ww]er wir sind`,
  `[Ww]arum (?:wir|zu uns)\\??`,
  `[Aa]bout us`,
  `[Ww]hat (?:we offer|you bring|you will do|you'll do)`,
];

// Single words and short forms, only a heading when they stand alone or before a colon.
const SHORT = [
  TOPIC,
  '(?:Ihre |Deine )?(?:Einsatzort|Arbeitszeit|Vergütung|Gehalt|Bewerbung|Kontaktdaten|Kontakt)',
  'Einleitung',
  'Stellenbeschreibung',
  'Rollenbeschreibung',
  'Unternehmensbeschreibung',
  'Das Unternehmen',
  'Chancengleichheit',
  '(?:Fachliche |Persönliche )(?:Anforderungen|Voraussetzungen|Kompetenzen|Qualifikationen)',
  '(?:Ihr |Dein )nächster Schritt',
  'Wir (?:bieten|erwarten|suchen)(?: (?:Dir|Ihnen|von Dir|von Ihnen))?',
  'Von Vorteil',
  'Wünschenswert',
  'Nice[ -]to[ -]have',
  'Requirements',
  'Qualifications',
];

const KNOWN_LINE = new RegExp(`^(?:${[...PHRASES, ...SHORT].join('|')})$`, 'iu');
const LABEL_AT_START = new RegExp(`^(${[...PHRASES, ...SHORT].join('|')})\\s*:\\s*(?=\\S)`, 'u');
// The next word starts a sentence, so "Deine Aufgaben im Team" isn't one.
const PHRASE_IN_TEXT = new RegExp(
  `(?<=^|\\s)(?=\\p{Lu})(${PHRASES.join('|')}):?\\s+(?=\\p{Lu}|[·•✓✔])`,
  'gu',
);

/** The whole line is a known heading, a colon at the end already removed. */
export function isKnownHeading(line: string): boolean {
  return KNOWN_LINE.test(line);
}

/** "Über uns: Wir sind…" in heading and text, null when the line doesn't start that way. */
export function splitHeadingLabel(line: string): [heading: string, text: string] | null {
  const label = LABEL_AT_START.exec(line);
  return label && [label[1], line.slice(label[0].length)];
}

/** Puts every known heading inside a text on a line of its own. */
export function breakAtKnownHeadings(text: string): string {
  return text.replace(PHRASE_IN_TEXT, '\n\n$1\n\n');
}
