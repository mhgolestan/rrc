import type { Database } from '@rrc/db';
import { createTestDatabase, insertDiner, insertRestaurant, insertTables } from '@rrc/db/testing';
import type { Diner, Table } from '@rrc/shared';
import { createApp } from '../src/app.ts';
import { issueToken } from '../src/auth/tokens.ts';
import { silentNotifier } from '../src/notify.ts';

export const SECRET = 'test-secret';
export const NOW = new Date('2026-12-01T18:00:00.000Z');

/** Friday 4 December 2026, 7:00 PM in Chicago */
export const FRIDAY_7PM = '2026-12-05T01:00:00.000Z';

export type TestContext = {
  db: Database;
  app: ReturnType<typeof createApp>;
  tables: Table[];
  diner: Diner;
  token: string;
};

/**
 * A Chicago restaurant open 17:00-22:00 every day with `tableCount` tables, and a logged-in diner.
 * `seats[i]` is the Seats of table i; tables beyond it get the default of 4.
 */
export function setup(tableCount = 2, seats: number[] = []): TestContext {
  if (seats.length > tableCount)
    throw new Error(`${seats.length} seats given for ${tableCount} tables`);
  const db = createTestDatabase();
  insertRestaurant(db);
  const tables = insertTables(db, 'test-bistro', tableCount, seats);
  const diner = insertDiner(db, { email: 'sam@example.com', name: 'Sam Rivera' });
  const app = createApp(db, { sessionSecret: SECRET, notifier: silentNotifier, now: () => NOW });
  return { db, app, tables, diner, token: tokenFor(diner) };
}

export function tokenFor(diner: Diner): string {
  return issueToken(diner.id, SECRET, NOW);
}
