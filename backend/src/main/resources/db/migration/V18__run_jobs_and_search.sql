-- What each run did to a job, written in the run's save transaction
CREATE TABLE run_job (
    id INTEGER PRIMARY KEY,
    run_id INTEGER NOT NULL REFERENCES run (id) ON DELETE CASCADE,
    job_id INTEGER NOT NULL REFERENCES job (id) ON DELETE CASCADE,
    outcome TEXT NOT NULL CHECK (outcome IN ('NEW', 'SORTED_OUT', 'GONE')),
    UNIQUE (run_id, job_id)
) STRICT;

CREATE INDEX run_job_job_id ON run_job (job_id);

-- Older runs: a job is NEW in the latest run that started before it was found and found any
INSERT INTO run_job (run_id, job_id, outcome)
SELECT run_id, id, 'NEW' FROM (
    SELECT job.id,
           (SELECT run.id FROM run
            WHERE run.started_at <= job.found_at AND run.new_job_count > 0
            ORDER BY run.started_at DESC, run.id DESC LIMIT 1) AS run_id
    FROM job)
WHERE run_id IS NOT NULL;

-- What the run searched for, copied from the profile at the start, null for the runs before
ALTER TABLE run ADD COLUMN location_plz TEXT;
ALTER TABLE run ADD COLUMN location_name TEXT;
ALTER TABLE run ADD COLUMN search_radius INTEGER;

CREATE TABLE run_search_term (
    id INTEGER PRIMARY KEY,
    run_id INTEGER NOT NULL REFERENCES run (id) ON DELETE CASCADE,
    term TEXT NOT NULL
) STRICT;

CREATE INDEX run_search_term_run_id ON run_search_term (run_id);
