-- Languages are stored by their enum name instead of an ISO code.
-- No CHECK on name, so adding a language needs no table rebuild.
CREATE TABLE user_profile_language_new (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    level TEXT NOT NULL CHECK (level IN ('BASIC', 'ADVANCED', 'VERY_GOOD', 'NATIVE'))
) STRICT;

INSERT INTO user_profile_language_new (id, name, level)
SELECT id,
       CASE code
           WHEN 'de' THEN 'GERMAN'
           WHEN 'en' THEN 'ENGLISH'
           WHEN 'fr' THEN 'FRENCH'
           WHEN 'es' THEN 'SPANISH'
           WHEN 'it' THEN 'ITALIAN'
           WHEN 'nl' THEN 'DUTCH'
           WHEN 'pl' THEN 'POLISH'
           WHEN 'ru' THEN 'RUSSIAN'
           WHEN 'uk' THEN 'UKRAINIAN'
           WHEN 'tr' THEN 'TURKISH'
           WHEN 'ar' THEN 'ARABIC'
           WHEN 'zh' THEN 'CHINESE'
       END,
       level
FROM user_profile_language;

DROP TABLE user_profile_language;
ALTER TABLE user_profile_language_new RENAME TO user_profile_language;
