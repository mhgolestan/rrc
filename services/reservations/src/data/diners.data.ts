import { newId, type Database } from '@rrc/db';
import type { Diner } from '@rrc/shared';

type DinerRow = {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  password_hash: string;
  created_at: string;
};

function toDiner(row: DinerRow): Diner {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    phone: row.phone,
    createdAt: row.created_at,
  };
}

export function findDinerById(db: Database, id: string): Diner | undefined {
  const row = db.prepare('SELECT * FROM diners WHERE id = ?').get(id) as DinerRow | undefined;
  return row && toDiner(row);
}

/** Includes the password hash, for login only. Never send passwordHash to a client. */
export function findDinerByEmail(
  db: Database,
  email: string,
): { diner: Diner; passwordHash: string } | undefined {
  const row = db.prepare('SELECT * FROM diners WHERE email = ?').get(email.trim()) as
    DinerRow | undefined;
  return row && { diner: toDiner(row), passwordHash: row.password_hash };
}

export function insertDiner(
  db: Database,
  fields: { email: string; name: string; phone: string | null; passwordHash: string },
): Diner {
  const diner: Diner = {
    id: newId('din'),
    email: fields.email.trim(),
    name: fields.name,
    phone: fields.phone,
    createdAt: new Date().toISOString(),
  };
  db.prepare(
    'INSERT INTO diners (id, email, name, phone, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(diner.id, diner.email, diner.name, diner.phone, fields.passwordHash, diner.createdAt);
  return diner;
}

export function updatePasswordHash(db: Database, dinerId: string, passwordHash: string): void {
  db.prepare('UPDATE diners SET password_hash = ? WHERE id = ?').run(passwordHash, dinerId);
}

export function updateDiner(
  db: Database,
  id: string,
  fields: { name?: string; phone?: string | null },
): Diner | undefined {
  const current = findDinerById(db, id);
  if (!current) return undefined;
  const next = {
    name: fields.name ?? current.name,
    phone: fields.phone === undefined ? current.phone : fields.phone,
  };
  db.prepare('UPDATE diners SET name = ?, phone = ? WHERE id = ?').run(next.name, next.phone, id);
  return { ...current, ...next };
}
