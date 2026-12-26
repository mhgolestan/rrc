-- canceled_at is a UTC ISO 8601 string from Date#toISOString(). Both are NULL until canceled.
ALTER TABLE reservations ADD COLUMN canceled_at TEXT;
ALTER TABLE reservations ADD COLUMN cancellation_reason TEXT;
