-- App config, one row. isSearchOnStartup and the LLM connection join later.
CREATE TABLE settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    zoom_level INTEGER NOT NULL DEFAULT 100 CHECK (zoom_level BETWEEN 50 AND 200 AND zoom_level % 10 = 0)
) STRICT;

INSERT INTO settings (id) VALUES (1);
