ALTER TABLE user_profile
    ADD COLUMN years_experience INTEGER CHECK (years_experience >= 0);
