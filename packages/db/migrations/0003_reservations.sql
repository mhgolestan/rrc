-- starts_at and ends_at are UTC ISO 8601 strings from Date#toISOString(),
-- e.g. 2026-12-05T00:00:00.000Z. Same format everywhere, so they sort and compare as text.
CREATE TABLE reservations (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants (id),
  table_id TEXT NOT NULL REFERENCES dining_tables (id),
  diner_id TEXT NOT NULL REFERENCES diners (id),
  party_size INTEGER NOT NULL CHECK (party_size > 0),
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'confirmed'
    CHECK (status IN ('confirmed', 'cancelled', 'completed', 'no_show')),
  created_at TEXT NOT NULL
) STRICT;

CREATE INDEX reservations_by_table_and_time ON reservations (table_id, starts_at);
CREATE INDEX reservations_by_diner ON reservations (diner_id, starts_at);
