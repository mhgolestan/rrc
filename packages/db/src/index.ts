import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

export { newId } from './ids.ts';

export type Database = DatabaseSync;

export const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const MIGRATIONS_DIR = fileURLToPath(new URL('../migrations/', import.meta.url));

/**
 * Load the repo-root .env into process.env. Values that are already set win,
 * so a test harness or a shell export can override anything in the file.
 */
export function loadRootEnv(): void {
  const envFile = path.join(REPO_ROOT, '.env');
  if (!existsSync(envFile)) return;
  for (const [key, value] of Object.entries(parseEnv(readFileSync(envFile, 'utf8')))) {
    process.env[key] ??= value;
  }
}

/** Read a required setting, with a message that says how to fix it. */
export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `${name} is missing. Copy .env.example to .env in the repo root (cp .env.example .env).`,
    );
  }
  return value;
}

/** DATABASE_URL is `file:` plus a path. Relative paths are relative to the repo root. */
export function databasePath(url: string): string {
  if (url === ':memory:') return url;
  if (!url.startsWith('file:')) {
    throw new Error(`DATABASE_URL must look like file:.data/rrc.db (got ${url})`);
  }
  const file = url.slice('file:'.length);
  return path.isAbsolute(file) ? file : path.join(REPO_ROOT, file);
}

export function openDatabase(url: string): Database {
  const file = databasePath(url);
  if (file !== ':memory:') mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA foreign_keys = ON');
  db.exec('PRAGMA busy_timeout = 5000');
  return db;
}

/**
 * Run `work` in a write transaction. BEGIN IMMEDIATE takes the write lock up front,
 * so two requests can't both see a table as free and both book it.
 */
export function transaction<T>(db: Database, work: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

/** Apply any migrations in packages/db/migrations that haven't run yet. Returns their names. */
export function migrate(db: Database): string[] {
  db.exec(
    'CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL) STRICT',
  );
  return transaction(db, () => {
    const applied = new Set(
      db
        .prepare('SELECT name FROM schema_migrations')
        .all()
        .map((row) => String(row.name)),
    );
    const pending = readdirSync(MIGRATIONS_DIR)
      .filter((file) => file.endsWith('.sql') && !applied.has(file))
      .sort();
    for (const file of pending) {
      db.exec(readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8'));
      db.prepare('INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)').run(
        file,
        new Date().toISOString(),
      );
    }
    return pending;
  });
}
