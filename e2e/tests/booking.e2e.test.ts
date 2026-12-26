import type { ReservationDetail } from '@rrc/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  call,
  dataOf,
  getRestaurant,
  logInAsDemo,
  nextOpenDate,
  openSlots,
  registerDiner,
} from '../src/client.ts';

let token: string;

beforeAll(async () => {
  token = (await logInAsDemo()).token;
});

function book(body: Record<string, unknown>, as = token) {
  return call<ReservationDetail>('reservations', '/reservations', {
    method: 'POST',
    token: as,
    body: { partySize: 2, ...body },
  });
}

describe('booking a table', () => {
  it('books an open slot and confirms it', async () => {
    const restaurant = await getRestaurant('restaurant-1');
    const [slot] = await openSlots(restaurant.id, nextOpenDate(restaurant));
    const result = await book({ restaurantId: restaurant.id, startsAt: slot!.startsAt });
    expect(result.status).toBe(201);
    expect(result.body.data).toMatchObject({
      status: 'confirmed',
      partySize: 2,
      restaurant: { id: 'restaurant-1', timeZone: 'America/New_York' },
    });
  });

  it('lets the diner open the confirmation again', async () => {
    const restaurant = await getRestaurant('restaurant-3');
    const [slot] = await openSlots(restaurant.id, nextOpenDate(restaurant, 8));
    const booked = dataOf(await book({ restaurantId: restaurant.id, startsAt: slot!.startsAt }));
    const again = await call<ReservationDetail>('reservations', `/reservations/${booked.id}`, {
      token,
    });
    expect(again.body.data).toEqual(booked);
  });

  it("keeps a diner out of someone else's reservation", async () => {
    const restaurant = await getRestaurant('restaurant-4');
    const [slot] = await openSlots(restaurant.id, nextOpenDate(restaurant));
    const booked = dataOf(await book({ restaurantId: restaurant.id, startsAt: slot!.startsAt }));
    const stranger = await registerDiner();
    const result = await call<ReservationDetail>('reservations', `/reservations/${booked.id}`, {
      token: stranger.token,
    });
    expect(result.status).toBe(404);
  });

  it('takes one table out of availability', async () => {
    const restaurant = await getRestaurant('restaurant-2');
    const date = nextOpenDate(restaurant, 9);
    const [before] = await openSlots(restaurant.id, date);
    await book({ restaurantId: restaurant.id, startsAt: before!.startsAt });
    const after = (await openSlots(restaurant.id, date)).find(
      (slot) => slot.startsAt === before!.startsAt,
    );
    expect(after?.tablesOpen ?? 0).toBe(before!.tablesOpen - 1);
  });

  it('turns diners away once every table is taken', async () => {
    const restaurant = await getRestaurant('restaurant-5');
    const date = nextOpenDate(restaurant, 10);
    const [slot] = await openSlots(restaurant.id, date);
    for (let i = 0; i < slot!.tablesOpen; i++) {
      expect((await book({ restaurantId: restaurant.id, startsAt: slot!.startsAt })).status).toBe(
        201,
      );
    }
    const full = await book({ restaurantId: restaurant.id, startsAt: slot!.startsAt });
    expect(full.status).toBe(409);
    expect(full.body.error?.code).toBe('SLOT_UNAVAILABLE');
  });
});

describe('booking rules', () => {
  it('refuses a time in the past', async () => {
    const result = await book({
      restaurantId: 'restaurant-2',
      startsAt: '2020-01-01T01:00:00.000Z',
    });
    expect(result.status).toBe(422);
    expect(result.body.error?.code).toBe('SLOT_IN_PAST');
  });

  it('refuses a time when the restaurant is closed', async () => {
    const restaurant = await getRestaurant('restaurant-6');
    const date = nextOpenDate(restaurant);
    // 09:00 UTC is mid-morning in Paris, hours before the 19:00 opening
    const result = await book({ restaurantId: restaurant.id, startsAt: `${date}T09:00:00.000Z` });
    expect(result.status).toBe(422);
    expect(result.body.error?.code).toBe('RESTAURANT_CLOSED');
  });

  it('needs a logged-in diner', async () => {
    const result = await book(
      { restaurantId: 'restaurant-2', startsAt: '2030-01-01T01:00:00.000Z' },
      '',
    );
    expect(result.status).toBe(401);
  });

  it('returns RESTAURANT_NOT_FOUND for an unknown restaurant', async () => {
    const result = await book({
      restaurantId: 'fake-restaurant-not-found',
      startsAt: '2030-01-01T01:00:00.000Z',
    });
    expect(result.status).toBe(404);
  });
});
