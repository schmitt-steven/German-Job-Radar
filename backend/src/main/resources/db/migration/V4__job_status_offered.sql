-- Adds OFFERED to the status CHECK. SQLite cant change a CHECK -> rebuild Job table
-- https://sqlite.org/lang_altertable.html#otheralter

PRAGMA foreign_keys = OFF;

-- Starts a transaction like BEGIN
SAVEPOINT rebuild_job;

CREATE TABLE job_new (
    id INTEGER PRIMARY KEY,
    found_at TEXT NOT NULL,
    opened_at TEXT,
    reaction TEXT NOT NULL DEFAULT 'NONE' CHECK (reaction IN ('NONE', 'HEARTED', 'EXCLUDED')),
    status TEXT NOT NULL DEFAULT 'NOT_APPLIED' CHECK (status IN ('NOT_APPLIED', 'APPLIED', 'OFFERED', 'REJECTED'))
) STRICT;

INSERT INTO job_new (id, found_at, opened_at, reaction, status)
SELECT id, found_at, opened_at, reaction, status FROM job;

DROP TABLE job;

ALTER TABLE job_new RENAME TO job;

CREATE INDEX job_found_at ON job (found_at);

RELEASE rebuild_job;

PRAGMA foreign_keys = ON;
