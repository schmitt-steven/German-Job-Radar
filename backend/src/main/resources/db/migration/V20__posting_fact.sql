-- What a posting says about the job, found by code. Filled at app start and whenever a posting changes
CREATE TABLE posting_fact (
    posting_id INTEGER NOT NULL REFERENCES job_posting (id) ON DELETE CASCADE,
    -- The display order
    position INTEGER NOT NULL,
    type TEXT NOT NULL,
    value TEXT,
    amount REAL,
    amount_to REAL,
    evidence TEXT,
    PRIMARY KEY (posting_id, position)
) STRICT;
