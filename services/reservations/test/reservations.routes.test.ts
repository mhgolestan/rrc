import { insertDiner, insertReservation } from '@rrc/db/testing';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { FRIDAY_7PM, NOW, setup, tokenFor, type TestContext } from './helpers.ts';

let ctx: TestContext;

beforeEach(() => {
  ctx = setup();
});

function book(body: Record<string, unknown>, token = ctx.token) {
  return request(ctx.app)
    .post('/reservations')
    .set('Authorization', `Bearer ${token}`)
    .send({ restaurantId: 'test-bistro', startsAt: FRIDAY_7PM, partySize: 2, ...body });
}

describe('POST /reservations', () => {
  it('books the first free table and returns the reservation', async () => {
    const res = await book({});
    expect(res.status).toBe(201);
    expect(res.headers.location).toBe(`/reservations/${res.body.data.id}`);
    expect(res.body.data).toMatchObject({
      restaurantId: 'test-bistro',
      dinerId: ctx.diner.id,
      partySize: 2,
      startsAt: FRIDAY_7PM,
      endsAt: '2026-12-05T02:30:00.000Z',
      status: 'confirmed',
      tableLabel: 'T1',
      restaurant: { name: 'Test Bistro', timeZone: 'America/Chicago' },
    });
  });

  it('stores trimmed special requests and returns them on read', async () => {
    const res = await book({ specialRequests: '  High chair, nut allergy  ' });
    expect(res.status).toBe(201);
    expect(res.body.data.specialRequests).toBe('High chair, nut allergy');
    const got = await request(ctx.app)
      .get(`/reservations/${res.body.data.id}`)
      .set('Authorization', `Bearer ${ctx.token}`);
    expect(got.body.data.specialRequests).toBe('High chair, nut allergy');
    const list = await request(ctx.app)
      .get('/reservations')
      .set('Authorization', `Bearer ${ctx.token}`);
    expect(list.body.data[0].specialRequests).toBe('High chair, nut allergy');
  });

  it('returns null special requests when omitted or blank', async () => {
    expect((await book({})).body.data.specialRequests).toBeNull();
    expect((await book({ specialRequests: '   ' })).body.data.specialRequests).toBeNull();
  });

  it('rejects special requests over 500 characters', async () => {
    const res = await book({ specialRequests: 'x'.repeat(501) });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('gives the next booking at the same time a different table', async () => {
    await book({});
    const res = await book({});
    expect(res.body.data.tableLabel).toBe('T2');
  });

  it('returns SLOT_UNAVAILABLE when every table is taken', async () => {
    await book({});
    await book({});
    const res = await book({});
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SLOT_UNAVAILABLE');
  });

  it('treats a cancelled reservation as a free table', async () => {
    const other = insertDiner(ctx.db);
    for (const table of ctx.tables) {
      insertReservation(ctx.db, {
        restaurantId: 'test-bistro',
        tableId: table.id,
        dinerId: other.id,
        startsAt: FRIDAY_7PM,
        endsAt: '2026-12-05T02:30:00.000Z',
        status: 'cancelled',
      });
    }
    const res = await book({});
    expect(res.status).toBe(201);
  });

  it('rejects a time that has already started', async () => {
    const res = await book({ startsAt: '2026-11-30T01:00:00.000Z' });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('SLOT_IN_PAST');
  });

  it('rejects a seating that would run past closing', async () => {
    // 9:00 PM Chicago, but the kitchen closes at 10:00 and a seating is 90 minutes
    const res = await book({ startsAt: '2026-12-05T03:00:00.000Z' });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('RESTAURANT_CLOSED');
  });

  it('rejects a start time with a UTC offset', async () => {
    const res = await book({ startsAt: '2026-12-04T19:00:00-06:00' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('returns RESTAURANT_NOT_FOUND for an unknown restaurant', async () => {
    const res = await book({ restaurantId: 'nope' });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('RESTAURANT_NOT_FOUND');
  });

  it('requires a logged-in diner', async () => {
    const res = await request(ctx.app).post('/reservations').send({});
    expect(res.status).toBe(401);
    expect(res.body).toEqual({
      data: null,
      error: { code: 'UNAUTHENTICATED', message: 'Log in to continue.' },
    });
  });

  describe('table assignment', () => {
    it('assigns the smallest free table that fits the party', async () => {
      ctx = setup(2, [6, 2]);
      const res = await book({ partySize: 2 });
      expect(res.status).toBe(201);
      expect(res.body.data.tableLabel).toBe('T2');
    });

    it('assigns a table with enough seats even when smaller tables are free', async () => {
      ctx = setup(3, [2, 4, 6]);
      const res = await book({ partySize: 6 });
      expect(res.status).toBe(201);
      expect(res.body.data.tableLabel).toBe('T3');
    });

    it('breaks ties by table id', async () => {
      ctx = setup(2, [4, 4]);
      expect((await book({ partySize: 3 })).body.data.tableLabel).toBe('T1');
    });

    it('skips a fitting table that is taken', async () => {
      ctx = setup(3, [2, 4, 6]);
      expect((await book({ partySize: 2 })).body.data.tableLabel).toBe('T1');
      expect((await book({ partySize: 2 })).body.data.tableLabel).toBe('T2');
    });

    it('returns SLOT_UNAVAILABLE when no free table fits', async () => {
      ctx = setup(2, [2, 4]);
      expect((await book({ partySize: 4 })).status).toBe(201);
      const res = await book({ partySize: 4 });
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('SLOT_UNAVAILABLE');
    });

    it('rejects a large party with PARTY_TOO_LARGE and the largest table size', async () => {
      ctx = setup(2, [2, 6]);
      const res = await book({ partySize: 7 });
      expect(res.status).toBe(422);
      expect(res.body.data).toBeNull();
      expect(res.body.error).toMatchObject({
        code: 'PARTY_TOO_LARGE',
        details: { maxPartySize: 6 },
      });
    });

    it('reports PARTY_TOO_LARGE before the past and closed-hours checks', async () => {
      ctx = setup(1, [4]);
      const past = await book({ partySize: 5, startsAt: '2026-11-30T01:00:00.000Z' });
      expect(past.body.error.code).toBe('PARTY_TOO_LARGE');
      const closed = await book({ partySize: 5, startsAt: '2026-12-05T03:00:00.000Z' });
      expect(closed.body.error.code).toBe('PARTY_TOO_LARGE');
    });

    it('reports PARTY_TOO_LARGE even when the largest table is taken', async () => {
      ctx = setup(1, [4]);
      await book({ partySize: 4 });
      expect((await book({ partySize: 5 })).body.error.code).toBe('PARTY_TOO_LARGE');
    });

    it('reports PARTY_TOO_LARGE with maxPartySize 0 at a restaurant with no tables', async () => {
      ctx = setup(0);
      const res = await book({ partySize: 2 });
      expect(res.status).toBe(422);
      expect(res.body.error).toMatchObject({
        code: 'PARTY_TOO_LARGE',
        details: { maxPartySize: 0 },
      });
    });

    it('leaves a reservation larger than its table untouched', async () => {
      const reservation = insertReservation(ctx.db, {
        restaurantId: 'test-bistro',
        tableId: ctx.tables[0]!.id,
        dinerId: ctx.diner.id,
        partySize: 6,
        startsAt: FRIDAY_7PM,
        endsAt: '2026-12-05T02:30:00.000Z',
      });
      const res = await request(ctx.app)
        .get(`/reservations/${reservation.id}`)
        .set('Authorization', `Bearer ${ctx.token}`);
      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({
        id: reservation.id,
        partySize: 6,
        tableLabel: 'T1',
        status: 'confirmed',
      });
    });
  });
});

describe('GET /reservations', () => {
  const seat = (startsAt: string, fields: Record<string, unknown> = {}) =>
    insertReservation(ctx.db, {
      restaurantId: 'test-bistro',
      tableId: ctx.tables[0]!.id,
      dinerId: ctx.diner.id,
      startsAt,
      endsAt: new Date(Date.parse(startsAt) + 90 * 60_000).toISOString(),
      ...fields,
    });

  it("returns only the diner's confirmed future reservations, soonest first", async () => {
    const later = seat('2026-12-09T01:00:00.000Z');
    const sooner = seat(FRIDAY_7PM);
    seat(new Date(NOW.getTime() - 86_400_000).toISOString()); // already started
    seat('2026-12-07T01:00:00.000Z', { status: 'cancelled' });
    seat('2026-12-06T01:00:00.000Z', { dinerId: insertDiner(ctx.db).id });

    const res = await request(ctx.app)
      .get('/reservations')
      .set('Authorization', `Bearer ${ctx.token}`);
    expect(res.status).toBe(200);
    expect(res.body.error).toBeNull();
    expect(res.body.data.map((r: { id: string }) => r.id)).toEqual([sooner.id, later.id]);
    expect(res.body.data[0].restaurant.timeZone).toBe('America/Chicago');
  });

  it('returns an empty list when there are none', async () => {
    const res = await request(ctx.app)
      .get('/reservations')
      .set('Authorization', `Bearer ${ctx.token}`);
    expect(res.body.data).toEqual([]);
  });

  it('requires login', async () => {
    const res = await request(ctx.app).get('/reservations');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });
});

describe('GET /reservations/:reservationId', () => {
  it("returns one of the diner's reservations", async () => {
    const booked = await book({});
    const res = await request(ctx.app)
      .get(`/reservations/${booked.body.data.id}`)
      .set('Authorization', `Bearer ${ctx.token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual(booked.body.data);
  });

  it("hides another diner's reservation", async () => {
    const booked = await book({});
    const stranger = insertDiner(ctx.db);
    const res = await request(ctx.app)
      .get(`/reservations/${booked.body.data.id}`)
      .set('Authorization', `Bearer ${tokenFor(stranger)}`);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('RESERVATION_NOT_FOUND');
  });

  it('returns RESERVATION_NOT_FOUND for an unknown id', async () => {
    const res = await request(ctx.app)
      .get('/reservations/rsv_NOPE')
      .set('Authorization', `Bearer ${ctx.token}`);
    expect(res.status).toBe(404);
  });
});

describe('POST /reservations/:reservationId/cancellation', () => {
  const cancel = (id: string, body: unknown = { reason: ' Plans changed ' }, token = ctx.token) =>
    request(ctx.app)
      .post(`/reservations/${id}/cancellation`)
      .set('Authorization', `Bearer ${token}`)
      .send(body as object);

  it('cancels, records the reason and frees the table', async () => {
    await book({});
    const booked = await book({});
    const res = await cancel(booked.body.data.id);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      status: 'cancelled',
      canceledAt: NOW.toISOString(),
      cancellationReason: 'Plans changed',
    });
    const list = await request(ctx.app)
      .get('/reservations')
      .set('Authorization', `Bearer ${ctx.token}`);
    expect(list.body.data).toHaveLength(1);
    const rebooked = await book({});
    expect(rebooked.status).toBe(201);
    expect(rebooked.body.data.tableLabel).toBe('T2');
  });

  it.each([{}, { reason: '' }, { reason: '   ' }, { reason: 'x'.repeat(501) }])(
    'rejects a missing or invalid reason %j',
    async (body) => {
      const booked = await book({});
      const res = await cancel(booked.body.data.id, body);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
    },
  );

  it("hides another diner's reservation", async () => {
    const booked = await book({});
    const stranger = insertDiner(ctx.db);
    const res = await cancel(booked.body.data.id, undefined, tokenFor(stranger));
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('RESERVATION_NOT_FOUND');
  });

  it('returns RESERVATION_NOT_FOUND for an unknown id', async () => {
    expect((await cancel('rsv_NOPE')).status).toBe(404);
  });

  it('rejects canceling twice', async () => {
    const booked = await book({});
    await cancel(booked.body.data.id);
    const res = await cancel(booked.body.data.id);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('RESERVATION_ALREADY_CANCELED');
  });

  it('rejects canceling a reservation that has started', async () => {
    const past = insertReservation(ctx.db, {
      restaurantId: 'test-bistro',
      tableId: ctx.tables[0]!.id,
      dinerId: ctx.diner.id,
      startsAt: '2026-11-30T01:00:00.000Z',
      endsAt: '2026-11-30T02:30:00.000Z',
    });
    const res = await cancel(past.id);
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('RESERVATION_ALREADY_STARTED');
  });

  it('requires login', async () => {
    const res = await request(ctx.app)
      .post('/reservations/rsv_x/cancellation')
      .send({ reason: 'x' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });
});
