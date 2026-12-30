import { IconName } from '../icons/icon-paths';
import { DescriptionBlock } from './description-format';
import { CardFact } from './job-facts';
import { Highlight, Tone, highlightText } from './text-highlight';

export interface OverviewChip {
  label: string;
  icon: IconName | null;
  tooltip: string;
  /** For screen readers, on top of the label. */
  note: string | null;
  /** Null if there is nothing to show in the text, then the chip is not a button. */
  highlight: Highlight | null;
}

export interface OverviewGroup {
  tone: Tone;
  name: string;
  chips: OverviewChip[];
}

export interface OverviewSource {
  facts: CardFact[];
  skills: string[];
  /** The board of the main posting, whose fields the facts without a sentence come from. */
  sourceLabel: string;
  title: string;
  blocks: DescriptionBlock[];
}

const SHOW_IN_TEXT = 'Im Text zeigen';

/** The groups of the overview, without the empty ones. */
export function overviewGroups(source: OverviewSource): OverviewGroup[] {
  const isFound = (highlight: Highlight) =>
    highlightText(source.title, source.blocks, highlight).isFound;

  const factChip = (fact: CardFact): OverviewChip => {
    const { label, conflictReason, evidence } = fact;
    const sentence: Highlight | null = evidence
      ? { label, tone: conflictReason ? 'conflict' : 'neutral', kind: 'sentence', text: evidence }
      : null;
    const highlight = sentence && isFound(sentence) ? sentence : null;
    const origin = evidence ?? `Angabe von ${source.sourceLabel}`;
    const hint = highlight ? null : origin;
    return {
      label,
      icon: conflictReason ? null : fact.icon,
      tooltip: [conflictReason, hint].filter((text) => text !== null).join('\n') || SHOW_IN_TEXT,
      note: conflictReason ?? hint,
      highlight,
    };
  };

  const skillChip = (skill: string): OverviewChip => {
    const word: Highlight = { label: skill, tone: 'match', kind: 'word', text: skill };
    const highlight = isFound(word) ? word : null;
    // The backend reads the raw text, so the only mention can be in the address of a link.
    const tooltip = highlight ? SHOW_IN_TEXT : 'Im angezeigten Text nicht gefunden';
    return { label: skill, icon: null, tooltip, note: highlight ? null : tooltip, highlight };
  };

  const conflicts = source.facts.filter((fact) => fact.conflictReason);
  const others = source.facts.filter((fact) => !fact.conflictReason);
  const groups: OverviewGroup[] = [
    { tone: 'conflict', name: 'Passt nicht', chips: conflicts.map(factChip) },
    { tone: 'match', name: 'Deine Skills im Text', chips: source.skills.map(skillChip) },
    { tone: 'neutral', name: 'Eckdaten', chips: others.map(factChip) },
  ];
  return groups.filter((group) => group.chips.length > 0);
}
