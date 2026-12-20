CREATE TABLE user_profile_education (
    id INTEGER PRIMARY KEY,
    degree_type TEXT NOT NULL CHECK (degree_type IN ('AUSBILDUNG', 'BACHELOR', 'MASTER', 'DIPLOM', 'PROMOTION', 'OTHER')),
    field_of_study TEXT NOT NULL COLLATE NOCASE,
    UNIQUE (degree_type, field_of_study)
) STRICT;
