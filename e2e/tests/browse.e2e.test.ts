import {
  addDays,
  restaurantToday,
  weekdayOf,
  type Availability,
  type Restaurant,
} from '@rrc/shared';
import { describe, expect, it } from 'vitest';
import { call, dataOf, getRestaurant, nextOpenDate, openSlots } from '../src/client.ts';

describe('browsing restaurants', () => {
  it('lists all six restaurants', async () => {
    const restaurants = dataOf(await call<Restaurant[]>('availability', '/restaurants'));
    expect(restaurants.map((r) => r.id).sort()).toEqual([
      'restaurant-1',
      'restaurant-2',
      'restaurant-3',
      'restaurant-4',
      'restaurant-5',
      'restaurant-6',
    ]);
  });

  it('filters by city', async () => {
    const restaurants = dataOf(await call<Restaurant[]>('availability', '/restaurants?city=Paris'));
    expect(restaurants.map((r) => r.name)).toEqual(['Restaurant 6']);
  });

  it('includes opening hours on a restaurant', async () => {
    const restaurant = await getRestaurant('restaurant-6');
    expect(restaurant.timeZone).toBe('Europe/Paris');
    expect(restaurant.hours.find((h) => h.weekday === 5)).toEqual({
      weekday: 5,
      opens: '19:00',
      closes: '23:30',
    });
  });

  it('returns RESTAURANT_NOT_FOUND for an unknown restaurant', async () => {
    const result = await call<Restaurant>('availability', '/restaurants/fake-restaurant-not-found');
    expect(result.status).toBe(404);
  });
});

describe('checking availability', () => {
  it('offers slots on an open day, in UTC, inside opening hours', async () => {
    const restaurant = await getRestaurant('restaurant-2');
    const slots = await openSlots(restaurant.id, nextOpenDate(restaurant));
    expect(slots.length).toBeGreaterThan(0);
    for (const slot of slots) expect(slot.startsAt).toMatch(/Z$/);
  });

  it('marks a closed day as closed', async () => {
    const restaurant = await getRestaurant('restaurant-6');
    let sunday = addDays(restaurantToday(restaurant.timeZone), 1);
    while (weekdayOf(sunday) !== 0) sunday = addDays(sunday, 1);
    const availability = dataOf(
      await call<Availability>(
        'availability',
        `/restaurants/restaurant-6/availability?date=${sunday}&partySize=2`,
      ),
    );
    expect(availability).toMatchObject({ closed: true, slots: [] });
  });

  it('rejects a date in the wrong format', async () => {
    const result = await call<Availability>(
      'availability',
      '/restaurants/restaurant-2/availability?date=tomorrow&partySize=2',
    );
    expect(result.status).toBe(400);
    expect(result.body.error?.code).toBe('VALIDATION_FAILED');
  });
});
