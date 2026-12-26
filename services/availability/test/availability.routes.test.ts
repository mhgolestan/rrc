import type { Database } from '@rrc/db';
import {
  createTestDatabase,
  insertDiner,
  insertReservation,
  insertRestaurant,
  insertTables,
} from '@rrc/db/testing';
import type { Table } from '@rrc/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';

// Test Bistro is in Chicago, open 17:00-22:00 every day, a seating every 30 minutes,
// 90 minutes per seating: eight slots from 5:00 PM to 8:30 PM local.
const NOW = new Date('2026-12-01T18:00:00.000Z');
const FRIDAY = '2026-12-04';
const FIVE_PM = '2026-12-04T23:00:00.000Z';
const FIVE_PM_ENDS = '2026-12-05T00:30:00.000Z';

let db: Database;
let tables: Table[];
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  db = createTestDatabase();
  insertRestaurant(db);
  tables = insertTables(db, 'test-bistro', 2);
  app = createApp(db, { now: () => NOW });
});

function book(tableId: string, status: 'confirmed' | 'cancelled' = 'confirmed') {
  const diner = insertDiner(db);
  insertReservation(db, {
    restaurantId: 'test-bistro',
    tableId,
    dinerId: diner.id,
    startsAt: FIVE_PM,
    endsAt: FIVE_PM_ENDS,
    status,
  });
}

describe('GET /restaurants/:restaurantId/availability', () => {
  it('lists every slot with the number of open tables', async () => {
    const res = await request(app).get(
      `/restaurants/test-bistro/availability?date=${FRIDAY}&partySize=2`,
    );
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      restaurantId: 'test-bistro',
      date: FRIDAY,
      timeZone: 'America/Chicago',
      partySize: 2,
      closed: false,
    });
    expect(res.body.data.slots).toHaveLength(8);
    expect(res.body.data.slots[0]).toEqual({
      startsAt: FIVE_PM,
      endsAt: FIVE_PM_ENDS,
      tablesOpen: 2,
    });
  });

  it('counts a table as taken while a reservation overlaps the slot', async () => {
    book(tables[0]!.id);
    const res = await request(app).get(
      `/restaurants/test-bistro/availability?date=${FRIDAY}&partySize=2`,
    );
    const opens = res.body.data.slots.map((slot: { tablesOpen: number }) => slot.tablesOpen);
    // 5:00 and 5:30 and 6:00 overlap the 5:00-6:30 booking, 6:30 does not
    expect(opens.slice(0, 4)).toEqual([1, 1, 1, 2]);
  });

  it('leaves out a slot once every table is taken', async () => {
    book(tables[0]!.id);
    book(tables[1]!.id);
    const res = await request(app).get(
      `/restaurants/test-bistro/availability?date=${FRIDAY}&partySize=2`,
    );
    expect(res.body.data.slots[0].startsAt).toBe('2026-12-05T00:30:00.000Z');
  });

  it('ignores cancelled reservations', async () => {
    book(tables[0]!.id, 'cancelled');
    const res = await request(app).get(
      `/restaurants/test-bistro/availability?date=${FRIDAY}&partySize=2`,
    );
    expect(res.body.data.slots[0].tablesOpen).toBe(2);
  });

  describe('with tables of different sizes', () => {
    // seats: 2, 4, 6
    beforeEach(() => {
      db.prepare('DELETE FROM dining_tables').run();
      tables = insertTables(db, 'test-bistro', 3, [2, 4, 6]);
    });

    const get = (partySize: number) =>
      request(app).get(
        `/restaurants/test-bistro/availability?date=${FRIDAY}&partySize=${partySize}`,
      );

    it('reports maxPartySize and counts only tables that fit the party', async () => {
      const counts: number[] = [];
      for (const size of [2, 3, 5]) {
        const res = await get(size);
        expect(res.body.data.maxPartySize).toBe(6);
        counts.push(res.body.data.slots[0].tablesOpen);
      }
      expect(counts).toEqual([3, 2, 1]);
    });

    it('does not open a slot when only too-small tables are free', async () => {
      book(tables[1]!.id);
      book(tables[2]!.id);
      const res = await get(3);
      expect(res.body.data.slots[0].startsAt).toBe('2026-12-05T00:30:00.000Z');
    });

    it('answers a large party with 200 and no slots', async () => {
      const res = await get(7);
      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({ closed: false, maxPartySize: 6, slots: [] });
    });
  });

  it('marks a day with no opening hours as closed', async () => {
    db.prepare('DELETE FROM opening_hours WHERE weekday = 5').run();
    const res = await request(app).get(
      `/restaurants/test-bistro/availability?date=${FRIDAY}&partySize=2`,
    );
    expect(res.body.data).toMatchObject({ closed: true, slots: [] });
  });

  it('reports closed, not a large party, for a large party on a closed day', async () => {
    db.prepare('DELETE FROM opening_hours WHERE weekday = 5').run();
    const res = await request(app).get(
      `/restaurants/test-bistro/availability?date=${FRIDAY}&partySize=20`,
    );
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ closed: true, maxPartySize: 4, slots: [] });
  });

  it('answers 200 with no slots when the restaurant has no tables', async () => {
    db.prepare('DELETE FROM dining_tables').run();
    const res = await request(app).get(
      `/restaurants/test-bistro/availability?date=${FRIDAY}&partySize=2`,
    );
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ closed: false, maxPartySize: 0, slots: [] });
  });

  it('leaves out slots that have already started', async () => {
    const lateFriday = createApp(db, { now: () => new Date('2026-12-05T01:10:00.000Z') });
    const res = await request(lateFriday).get(
      `/restaurants/test-bistro/availability?date=${FRIDAY}&partySize=2`,
    );
    expect(res.body.data.slots[0].startsAt).toBe('2026-12-05T01:30:00.000Z');
  });

  it('rejects a malformed date', async () => {
    const res = await request(app).get(
      '/restaurants/test-bistro/availability?date=12/04/2026&partySize=2',
    );
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(res.body.error.details[0].path).toBe('date');
  });

  it('returns RESTAURANT_NOT_FOUND for an unknown restaurant', async () => {
    const res = await request(app).get(`/restaurants/nope/availability?date=${FRIDAY}&partySize=2`);
    expect(res.status).toBe(404);
  });
});
