import { cardFacts } from './job-facts';
import { JobFact } from './job-types';

const NO_DETAILS = { amount: null, amountTo: null, isConflict: false, evidence: null };

const FULL_TIME: JobFact = { ...NO_DETAILS, type: 'WORKING_TIME', value: 'FULL_TIME' };
const PART_TIME: JobFact = { ...NO_DETAILS, type: 'WORKING_TIME', value: 'PART_TIME' };
const MINI_JOB: JobFact = { ...NO_DETAILS, type: 'WORKING_TIME', value: 'MINI_JOB' };
const SHIFT_WORK: JobFact = { ...NO_DETAILS, type: 'WORKING_TIME', value: 'SHIFT_WORK' };
const BEGINNER_FRIENDLY: JobFact = { ...NO_DETAILS, type: 'BEGINNER_FRIENDLY', value: null };
const SEVERAL_YEARS: JobFact = { ...NO_DETAILS, type: 'EXPERIENCE', value: 'SEVERAL_YEARS' };
const SALARY: JobFact = {
  ...NO_DETAILS,
  type: 'SALARY',
  value: 'YEAR',
  amount: 42000,
  amountTo: 48000,
};
const HOME_OFFICE: JobFact = { ...NO_DETAILS, type: 'HOME_OFFICE', value: 'POSSIBLE' };
const FIXED_TERM: JobFact = { ...NO_DETAILS, type: 'CONTRACT', value: 'FIXED_TERM' };
const PERMANENT: JobFact = { ...NO_DETAILS, type: 'CONTRACT', value: 'PERMANENT' };

const labels = (facts: JobFact[]) => cardFacts(facts, null).map((fact) => fact.label);

describe('cardFacts', () => {
  it('keeps the given order', () => {
    expect(labels([FULL_TIME, PART_TIME, BEGINNER_FRIENDLY, SALARY])).toEqual([
      'Teilzeit möglich',
      'Einsteigerfreundlich',
      '42.000–48.000 €',
    ]);
  });

  it('is empty without a fact that stands out', () => {
    expect(labels([])).toEqual([]);
    expect(labels([FULL_TIME, PERMANENT])).toEqual([]);
  });

  it('shows at most four facts, not counting the left out ones', () => {
    expect(
      labels([FULL_TIME, SHIFT_WORK, SEVERAL_YEARS, SALARY, HOME_OFFICE, FIXED_TERM]),
    ).toEqual(['Schichtarbeit', 'Mehrjährige Erfahrung', '42.000–48.000 €', 'Homeoffice möglich']);
  });

  it('shows a conflict with the warning icon, the others with their own', () => {
    const icons = cardFacts([SHIFT_WORK, { ...SEVERAL_YEARS, isConflict: true }, HOME_OFFICE], 1).map(
      (fact) => fact.icon,
    );

    expect(icons).toEqual(['event-schedule', 'warning-alt', 'home']);
  });

  it.each<[Partial<JobFact>, number | null, string]>([
    [{ amount: 5 }, 3, 'Verlangt 5+ Jahre, du hast 3'],
    [{ value: 'SOME_EXPERIENCE' }, 0, 'Verlangt Berufserfahrung, du hast 0 Jahre'],
    [{}, 1, 'Verlangt mehrjährige Erfahrung, du hast 1 Jahr'],
    [{ amount: 5 }, null, 'Verlangt 5+ Jahre'],
  ])('gives the reason of the conflict %o with %s years', (overrides, years, reason) => {
    const fact = { ...SEVERAL_YEARS, ...overrides, isConflict: true } as JobFact;

    expect(cardFacts([fact], years)[0].conflictReason).toBe(reason);
  });

  it('passes on the sentence of a fact, null for one from a field', () => {
    const facts = cardFacts([SHIFT_WORK, { ...HOME_OFFICE, evidence: 'Homeoffice möglich' }], null);

    expect(facts.map((fact) => fact.evidence)).toEqual([null, 'Homeoffice möglich']);
  });

  it('has no reason without a conflict', () => {
    expect(cardFacts([SEVERAL_YEARS], 5)[0].conflictReason).toBeNull();
  });

  it('tells part-time only from part-time possible', () => {
    expect(labels([PART_TIME])).toEqual(['Nur Teilzeit']);
    expect(labels([FULL_TIME, PART_TIME])).toEqual(['Teilzeit möglich']);
    expect(labels([MINI_JOB])).toEqual(['Mini-Job']);
  });

  it.each<[JobFact, string]>([
    [{ ...NO_DETAILS, type: 'EXPERIENCE', value: 'FIRST_EXPERIENCE' }, 'Erste Erfahrung'],
    [{ ...NO_DETAILS, type: 'EXPERIENCE', value: 'SOME_EXPERIENCE' }, 'Berufserfahrung'],
    [{ ...NO_DETAILS, type: 'EXPERIENCE', value: 'MANY_YEARS' }, 'Langjährige Erfahrung'],
    [{ ...SEVERAL_YEARS, amount: 3 } as JobFact, '3+ Jahre Erfahrung'],
    [{ ...SALARY, amountTo: null } as JobFact, '42.000 €'],
    [{ ...SALARY, amountTo: 42000 } as JobFact, '42.000 €'],
    [{ ...SALARY, value: 'MONTH', amount: 1200, amountTo: null } as JobFact, '1.200 € pro Monat'],
    [
      { ...SALARY, value: 'HOUR', amount: 15.5, amountTo: 18 } as JobFact,
      '15,50–18,00 € pro Stunde',
    ],
    [{ ...NO_DETAILS, type: 'HOME_OFFICE', value: 'FULL' }, '100 % Homeoffice'],
    [FIXED_TERM, 'Befristet'],
    [{ ...FIXED_TERM, amount: 12 } as JobFact, 'Befristet (12 Monate)'],
  ])('labels %o', (fact, label) => {
    expect(labels([fact])).toEqual([label]);
  });
});
