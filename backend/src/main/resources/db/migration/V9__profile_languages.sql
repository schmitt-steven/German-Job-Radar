CREATE TABLE user_profile_language (
    id INTEGER PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    level TEXT NOT NULL CHECK (level IN ('BASIC', 'ADVANCED', 'VERY_GOOD', 'NATIVE'))
) STRICT;
