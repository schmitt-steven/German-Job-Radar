-- Filled by the next run, until then no job has a distance
ALTER TABLE job_posting ADD COLUMN latitude REAL;
ALTER TABLE job_posting ADD COLUMN longitude REAL;

ALTER TABLE user_profile ADD COLUMN location_latitude REAL;
ALTER TABLE user_profile ADD COLUMN location_longitude REAL;
