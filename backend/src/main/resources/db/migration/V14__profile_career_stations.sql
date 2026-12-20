-- Dates as 'YYYY-MM' text, which sorts in date order.
CREATE TABLE user_profile_career_station (
    id INTEGER PRIMARY KEY,
    employer TEXT NOT NULL,
    role TEXT NOT NULL,
    start_date TEXT NOT NULL CHECK (start_date GLOB '[0-9][0-9][0-9][0-9]-[01][0-9]'),
    end_date TEXT CHECK (end_date IS NULL OR (end_date GLOB '[0-9][0-9][0-9][0-9]-[01][0-9]' AND end_date >= start_date)),
    description TEXT
) STRICT;
