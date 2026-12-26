import { createTestDatabase, insertRestaurant } from '@rrc/db/testing';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';

let app: ReturnType<typeof createApp>;

beforeEach(() => {
  const db = createTestDatabase();
  insertRestaurant(db, { id: 'restaurant-2', name: 'Restaurant 2', city: 'Chicago' });
  insertRestaurant(db, {
    id: 'restaurant-3',
    name: 'Restaurant 3',
    city: 'Brooklyn',
    timeZone: 'America/New_York',
  });
  app = createApp(db);
});

describe('GET /restaurants', () => {
  it('lists every restaurant by name', async () => {
    const res = await request(app).get('/restaurants');
    expect(res.status).toBe(200);
    expect(res.body.error).toBeNull();
    expect(res.body.data.map((r: { id: string }) => r.id)).toEqual([
      'restaurant-2',
      'restaurant-3',
    ]);
  });

  it('filters by city, ignoring case', async () => {
    const res = await request(app).get('/restaurants?city=brooklyn');
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].timeZone).toBe('America/New_York');
  });
});

describe('GET /restaurants/:restaurantId', () => {
  it('returns the restaurant with its opening hours', async () => {
    const res = await request(app).get('/restaurants/restaurant-2');
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: 'restaurant-2', timeZone: 'America/Chicago' });
    expect(res.body.data.hours).toHaveLength(7);
  });

  it('returns RESTAURANT_NOT_FOUND for an unknown id', async () => {
    const res = await request(app).get('/restaurants/nope');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      data: null,
      error: { code: 'RESTAURANT_NOT_FOUND', message: 'No restaurant with id nope.' },
    });
  });
});

describe('unknown routes', () => {
  it('still answer with an envelope', async () => {
    const res = await request(app).get('/menus');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
