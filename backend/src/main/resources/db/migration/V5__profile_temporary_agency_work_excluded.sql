ALTER TABLE user_profile
    ADD COLUMN is_temporary_agency_work_excluded INTEGER NOT NULL DEFAULT 0
    CHECK (is_temporary_agency_work_excluded IN (0, 1));
