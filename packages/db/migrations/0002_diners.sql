CREATE TABLE diners (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  phone TEXT,
  password_hash TEXT NOT NULL, -- scrypt, see services/reservations/src/auth/passwords.ts
  created_at TEXT NOT NULL
) STRICT;
