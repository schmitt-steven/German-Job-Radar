-- The sort key of RELEVANCE, computed in code, filled at app start.
ALTER TABLE job ADD COLUMN relevance_points INTEGER NOT NULL DEFAULT 0;
