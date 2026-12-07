ALTER TABLE user_profile
    ADD COLUMN level TEXT CHECK (level IN ('JUNIOR', 'MID', 'SENIOR', 'LEAD', 'PRINCIPAL'));
