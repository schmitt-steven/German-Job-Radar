import { JobView, SourceType } from '../status/status-types';

export interface JobSummary {
  id: number;
  title: string;
  company: string;
  location: string;
  /** Straight-line km from the profile's place, null until a search has found the place's coordinates. */
  distanceKm: number | null;
  sources: SourceType[];
  publishedAt: string | null;
  status: JobStatus;
  reaction: Reaction;
  isNew: boolean;
  isSeen: boolean;
  isOnline: boolean;
  isTemporaryAgencyWork: boolean;
  /** Empty for a normal job, two only for "Praktikum / Werkstudent". */
  jobKinds: JobKind[];
  /** All facts of the main posting in display order. */
  facts: JobFact[];
}

/** Something the posting says about the job, see docs/api.md. */
export type JobFact = {
  /** True if it clearly conflicts with the current profile. */
  isConflict: boolean;
  /** The sentence it was found in, null if it comes from a field of the source. */
  evidence: string | null;
} & (
  | {
      type: 'WORKING_TIME';
      value: 'FULL_TIME' | 'PART_TIME' | 'MINI_JOB' | 'SHIFT_WORK';
      amount: null;
      amountTo: null;
    }
  | { type: 'BEGINNER_FRIENDLY'; value: null; amount: null; amountTo: null }
  /** `amount` is the minimum years, if stated. */
  | { type: 'EXPERIENCE'; value: ExperienceNeeded; amount: number | null; amountTo: null }
  /** In €, `amountTo` is null for a fixed salary. */
  | { type: 'SALARY'; value: SalaryPeriod; amount: number; amountTo: number | null }
  | { type: 'HOME_OFFICE'; value: 'POSSIBLE' | 'FULL'; amount: null; amountTo: null }
  /** `amount` is the months of a fixed term, if stated. */
  | { type: 'CONTRACT'; value: 'FIXED_TERM' | 'PERMANENT'; amount: number | null; amountTo: null }
);

export type ExperienceNeeded =
  'FIRST_EXPERIENCE' | 'SOME_EXPERIENCE' | 'SEVERAL_YEARS' | 'MANY_YEARS';

export type SalaryPeriod = 'YEAR' | 'MONTH' | 'HOUR';

export interface JobPosting {
  id: number;
  source: SourceType;
  url: string;
  title: string;
  company: string | null;
  location: string | null;
  description: string | null;
  publishedAt: string | null;
  isTemporaryAgencyWork: boolean;
  lastSeenAt: string;
  goneAt: string | null;
  isMain: boolean;
}

export interface JobDetail extends JobSummary {
  /** The profile skills the main posting mentions, in the order they are shown. */
  mentionedSkills: string[];
  /** Why the main posting's description couldn't be loaded, only set by opening the job. */
  descriptionError: string | null;
  postings: JobPosting[];
}

/** The fields `PATCH /api/jobs/{id}` accepts, any subset. */
export interface JobUpdate {
  status?: JobStatus;
  reaction?: Reaction;
}

export type JobKind = 'APPRENTICESHIP' | 'INTERNSHIP' | 'WORKING_STUDENT' | 'SELF_EMPLOYED';

export type JobStatus = 'NOT_APPLIED' | 'APPLIED' | 'OFFERED' | 'REJECTED';

export type Reaction = 'NONE' | 'HEARTED' | 'EXCLUDED';

export interface JobFilter {
  view: JobView;
  query: string | null;
  company: string | null;
  location: string | null;
  source: SourceType[];
  sort: JobSorting;
}

export type JobSorting = 'DATE' | 'RELEVANCE' | 'DISTANCE';

export interface LocationAndCompanyValues {
  locations: string[];
  companies: string[];
}
