import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { databasePath, migrate, REPO_ROOT } from '../src/index.ts';
import { DEMO_DINER, seed, seedIfEmpty } from '../src/seed.ts';
import { createTestDatabase } from '../src/testing.ts';

describe('databasePath', () => {
  it('resolves relative file URLs against the repo root', () => {
    expect(databasePath('file:.data/rrc.db')).toBe(path.join(REPO_ROOT, '.data/rrc.db'));
  });

  it('keeps absolute paths', () => {
    expect(databasePath('file:/tmp/rrc.db')).toBe('/tmp/rrc.db');
  });

  it('rejects anything that is not a file URL', () => {
    expect(() => databasePath('postgres://localhost/rrc')).toThrow(/file:/);
  });
});

describe('migrate', () => {
  it('only applies each migration once', () => {
    const db = createTestDatabase();
    expect(migrate(db)).toEqual([]);
  });
});

describe('seed', () => {
  const now = new Date('2026-11-18T15:00:00Z');

  it('creates restaurants, tables, diners and reservations', () => {
    const db = createTestDatabase();
    const summary = seed(db, { now });
    expect(summary.restaurants).toBe(6);
    expect(summary.tables).toBe(45);
    expect(summary.reservations).toBeGreaterThan(200);
  });

  it('never double-books a table', () => {
    const db = createTestDatabase();
    seed(db, { now });
    const overlaps = db
      .prepare(
        `SELECT COUNT(*) AS count FROM reservations a JOIN reservations b
           ON a.table_id = b.table_id AND a.id < b.id
          AND a.starts_at < b.ends_at AND a.ends_at > b.starts_at`,
      )
      .get();
    expect(overlaps?.count).toBe(0);
  });

  it('gives the demo diner upcoming reservations', () => {
    const db = createTestDatabase();
    seed(db, { now });
    const rows = db
      .prepare('SELECT status FROM reservations WHERE diner_id = ? ORDER BY starts_at')
      .all(DEMO_DINER.id);
    expect(rows.map((row) => row.status)).toEqual(['completed', 'confirmed', 'confirmed']);
  });

  it('seedIfEmpty leaves an existing database alone', () => {
    const db = createTestDatabase();
    expect(seedIfEmpty(db, { now })).not.toBeNull();
    expect(seedIfEmpty(db, { now })).toBeNull();
  });
});
