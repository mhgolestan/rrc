-- Seats: how many people one table holds. Existing tables default to 4.
ALTER TABLE dining_tables ADD COLUMN seats INTEGER NOT NULL DEFAULT 4 CHECK (seats > 0);
