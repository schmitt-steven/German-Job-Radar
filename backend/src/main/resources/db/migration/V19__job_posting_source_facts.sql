-- What the source's fields say about the job. Saved postings get them when a run finds them again
ALTER TABLE job_posting ADD COLUMN job_kind TEXT;
ALTER TABLE job_posting ADD COLUMN salary_from REAL;
ALTER TABLE job_posting ADD COLUMN salary_to REAL;
ALTER TABLE job_posting ADD COLUMN salary_period TEXT;
ALTER TABLE job_posting ADD COLUMN contract_type TEXT;
ALTER TABLE job_posting ADD COLUMN contract_months INTEGER;
ALTER TABLE job_posting ADD COLUMN is_home_office_possible INTEGER NOT NULL DEFAULT 0 CHECK (is_home_office_possible IN (0, 1));
ALTER TABLE job_posting ADD COLUMN home_office_percent INTEGER;
-- Comma-separated
ALTER TABLE job_posting ADD COLUMN working_times TEXT NOT NULL DEFAULT '';
ALTER TABLE job_posting ADD COLUMN is_career_changer_welcome INTEGER NOT NULL DEFAULT 0 CHECK (is_career_changer_welcome IN (0, 1));
