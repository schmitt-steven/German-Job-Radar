import { IconName } from '../icons/icon-paths';
import { ExperienceNeeded, JobFact, SalaryPeriod } from './job-types';

const MAX_CARD_FACTS = 4;

const EXPERIENCE_LABELS: Record<ExperienceNeeded, string> = {
  FIRST_EXPERIENCE: 'Erste Erfahrung',
  SOME_EXPERIENCE: 'Berufserfahrung',
  SEVERAL_YEARS: 'Mehrjährige Erfahrung',
  MANY_YEARS: 'Langjährige Erfahrung',
};

const EXPERIENCE_DEMANDS: Record<ExperienceNeeded, string> = {
  FIRST_EXPERIENCE: 'erste Erfahrung',
  SOME_EXPERIENCE: 'Berufserfahrung',
  SEVERAL_YEARS: 'mehrjährige Erfahrung',
  MANY_YEARS: 'langjährige Erfahrung',
};

const FACT_ICONS: Record<JobFact['type'], IconName> = {
  WORKING_TIME: 'time',
  BEGINNER_FRIENDLY: 'sprout',
  EXPERIENCE: 'portfolio',
  SALARY: 'currency-euro',
  HOME_OFFICE: 'home',
  CONTRACT: 'license',
};

const SALARY_SUFFIXES: Record<SalaryPeriod, string> = {
  YEAR: '',
  MONTH: ' pro Monat',
  HOUR: ' pro Stunde',
};

const wholeEuroFormat = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });
const centFormat = new Intl.NumberFormat('de-DE', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export interface CardFact {
  icon: IconName;
  label: string;
  /** Why it conflicts with the profile, null if it doesn't. */
  conflictReason: string | null;
  /** The sentence it was found in, null if it comes from a field of the source. */
  evidence: string | null;
}

/** The first facts that stand out, in the given order. The profile's years only word the reason of a conflict. */
export function cardFacts(facts: JobFact[], yearsExperience: number | null): CardFact[] {
  return facts
    .flatMap((fact): CardFact[] => {
      const label = cardLabel(fact, facts);
      if (!label) {
        return [];
      }
      return [
        {
          icon: cardIcon(fact),
          label,
          conflictReason: fact.isConflict ? conflictReason(fact, yearsExperience) : null,
          evidence: fact.evidence,
        },
      ];
    })
    .slice(0, MAX_CARD_FACTS);
}

/** A conflict shows the warning in place of the fact's own icon. */
function cardIcon(fact: JobFact): IconName {
  if (fact.isConflict) {
    return 'warning-alt';
  }
  return fact.value === 'SHIFT_WORK' ? 'event-schedule' : FACT_ICONS[fact.type];
}

/** "Verlangt 5+ Jahre, du hast 3". Only experience can conflict. */
function conflictReason(fact: JobFact, yearsExperience: number | null): string {
  if (fact.type !== 'EXPERIENCE') {
    return 'Passt nicht zu deinem Profil';
  }
  const demand = fact.amount ? `${fact.amount}+ Jahre` : EXPERIENCE_DEMANDS[fact.value];
  if (yearsExperience === null) {
    return `Verlangt ${demand}`;
  }
  const unit = fact.amount ? '' : yearsExperience === 1 ? ' Jahr' : ' Jahre';
  return `Verlangt ${demand}, du hast ${yearsExperience}${unit}`;
}

/** Null for what is the norm: full-time and a permanent contract. */
function cardLabel(fact: JobFact, facts: JobFact[]): string | null {
  switch (fact.type) {
    case 'WORKING_TIME':
      switch (fact.value) {
        case 'FULL_TIME':
          return null;
        case 'PART_TIME':
          return facts.some((other) => other.value === 'FULL_TIME')
            ? 'Teilzeit möglich'
            : 'Nur Teilzeit';
        case 'MINI_JOB':
          return 'Mini-Job';
        case 'SHIFT_WORK':
          return 'Schichtarbeit';
      }
    case 'BEGINNER_FRIENDLY':
      return 'Einsteigerfreundlich';
    case 'EXPERIENCE':
      return fact.amount ? `${fact.amount}+ Jahre Erfahrung` : EXPERIENCE_LABELS[fact.value];
    case 'SALARY':
      return formatSalary(fact.value, fact.amount, fact.amountTo);
    case 'HOME_OFFICE':
      return fact.value === 'FULL' ? '100 % Homeoffice' : 'Homeoffice möglich';
    case 'CONTRACT':
      if (fact.value === 'PERMANENT') {
        return null;
      }
      return fact.amount
        ? `Befristet (${fact.amount} ${fact.amount === 1 ? 'Monat' : 'Monate'})`
        : 'Befristet';
  }
}

function formatSalary(period: SalaryPeriod, from: number, to: number | null): string {
  const hasCents =
    period === 'HOUR' && [from, to ?? from].some((euros) => !Number.isInteger(euros));
  const format = hasCents ? centFormat : wholeEuroFormat;
  const range =
    to === null || to === from
      ? format.format(from)
      : `${format.format(from)}–${format.format(to)}`;
  return `${range} €${SALARY_SUFFIXES[period]}`;
}
