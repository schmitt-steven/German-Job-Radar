import { parseDescription } from './description-format';
import { CardFact } from './job-facts';
import { OverviewSource, overviewGroups } from './overview-groups';

const CONFLICT: CardFact = {
  icon: 'warning-alt',
  label: '5+ Jahre Erfahrung',
  conflictReason: 'Verlangt 5+ Jahre, du hast 3',
  evidence: 'Mindestens 5 Jahre Berufserfahrung',
};
const HOME_OFFICE: CardFact = {
  icon: 'home',
  label: 'Homeoffice möglich',
  conflictReason: null,
  evidence: 'Bis zu drei Tage Homeoffice',
};
const PART_TIME: CardFact = {
  icon: 'time',
  label: 'Teilzeit möglich',
  conflictReason: null,
  evidence: null,
};

const DESCRIPTION =
  '- Mindestens 5 Jahre Berufserfahrung\n- Bis zu drei Tage Homeoffice\n- Java und Git';

function groups(source: Partial<OverviewSource>) {
  return overviewGroups({
    facts: [],
    skills: [],
    sourceLabel: 'Arbeitsagentur',
    title: 'Entwickler',
    blocks: parseDescription(DESCRIPTION),
    ...source,
  });
}

describe('overviewGroups', () => {
  it('puts conflicts first, then the skills, then the other facts', () => {
    const all = groups({ facts: [PART_TIME, CONFLICT, HOME_OFFICE], skills: ['Java', 'Git'] });

    expect(all.map((group) => [group.name, group.chips.map((chip) => chip.label)])).toEqual([
      ['Passt nicht', ['5+ Jahre Erfahrung']],
      ['Deine Skills im Text', ['Java', 'Git']],
      ['Eckdaten', ['Teilzeit möglich', 'Homeoffice möglich']],
    ]);
  });

  it('leaves out empty groups', () => {
    expect(groups({ skills: ['Java'] }).map((group) => group.name)).toEqual([
      'Deine Skills im Text',
    ]);
    expect(groups({})).toEqual([]);
  });

  it('shows an icon only for the other facts', () => {
    const all = groups({ facts: [CONFLICT, HOME_OFFICE], skills: ['Java'] });

    expect(all.map((group) => group.chips[0].icon)).toEqual([null, null, 'home']);
  });

  it('explains a conflict and highlights its sentence', () => {
    const [chip] = groups({ facts: [CONFLICT] })[0].chips;

    expect(chip.tooltip).toBe('Verlangt 5+ Jahre, du hast 3');
    expect(chip.note).toBe('Verlangt 5+ Jahre, du hast 3');
    expect(chip.highlight).toEqual({
      label: '5+ Jahre Erfahrung',
      tone: 'conflict',
      kind: 'sentence',
      text: 'Mindestens 5 Jahre Berufserfahrung',
    });
  });

  it('names the source of a fact from its fields, with nothing to highlight', () => {
    const [chip] = groups({ facts: [PART_TIME] })[0].chips;

    expect(chip.tooltip).toBe('Angabe von Arbeitsagentur');
    expect(chip.highlight).toBeNull();
  });

  it('shows the sentence as tooltip if the text does not have it', () => {
    const blocks = parseDescription('Ein anderer Text');

    const [conflict, fact] = groups({ facts: [CONFLICT, HOME_OFFICE], blocks });

    expect(conflict.chips[0].tooltip).toBe(
      'Verlangt 5+ Jahre, du hast 3\nMindestens 5 Jahre Berufserfahrung',
    );
    expect(conflict.chips[0].highlight).toBeNull();
    expect(fact.chips[0].tooltip).toBe('Bis zu drei Tage Homeoffice');
    expect(fact.chips[0].highlight).toBeNull();
  });

  it('gives a skill that only stands in a link address nothing to highlight', () => {
    const blocks = parseDescription('[Mehr](https://example.test/java/jobs)');

    const [chip] = groups({ skills: ['Java'], blocks })[0].chips;

    expect(chip.highlight).toBeNull();
  });
});
