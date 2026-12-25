CREATE TABLE restaurants (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  cuisine TEXT NOT NULL,
  neighborhood TEXT NOT NULL,
  city TEXT NOT NULL,
  time_zone TEXT NOT NULL,                     -- IANA name, e.g. America/Chicago
  phone TEXT NOT NULL,
  slot_minutes INTEGER NOT NULL DEFAULT 15,    -- a seating can start this often
  seating_minutes INTEGER NOT NULL DEFAULT 90  -- how long a table is held
) STRICT;

CREATE TABLE opening_hours (
  restaurant_id TEXT NOT NULL REFERENCES restaurants (id) ON DELETE CASCADE,
  weekday INTEGER NOT NULL CHECK (weekday BETWEEN 0 AND 6), -- 0 = Sunday
  opens TEXT NOT NULL,                                       -- HH:MM, restaurant local time
  closes TEXT NOT NULL,                                      -- HH:MM, restaurant local time
  PRIMARY KEY (restaurant_id, weekday)
) STRICT;

CREATE TABLE dining_tables (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants (id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  UNIQUE (restaurant_id, label)
) STRICT;
