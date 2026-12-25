import { describe, expect, it } from 'vitest';
import { CreateReservationBody, GetAvailabilityQuery, RegisterDinerBody } from '../src/schemas.ts';

describe('CreateReservationBody', () => {
  it('accepts a UTC start time', () => {
    const result = CreateReservationBody.safeParse({
      restaurantId: 'harbor-and-vine',
      startsAt: '2026-12-05T00:00:00.000Z',
      partySize: 2,
    });
    expect(result.success).toBe(true);
  });

  it('rejects a start time with an offset', () => {
    const result = CreateReservationBody.safeParse({
      restaurantId: 'harbor-and-vine',
      startsAt: '2026-12-04T19:00:00-05:00',
      partySize: 2,
    });
    expect(result.success).toBe(false);
  });
});

describe('GetAvailabilityQuery', () => {
  it('coerces partySize from a query string', () => {
    expect(GetAvailabilityQuery.parse({ date: '2026-12-04', partySize: '4' })).toEqual({
      date: '2026-12-04',
      partySize: 4,
    });
  });

  it('rejects a party of zero', () => {
    expect(GetAvailabilityQuery.safeParse({ date: '2026-12-04', partySize: '0' }).success).toBe(
      false,
    );
  });
});

describe('RegisterDinerBody', () => {
  it('requires a password of at least 10 characters', () => {
    const result = RegisterDinerBody.safeParse({
      email: 'sam@example.com',
      name: 'Sam',
      password: 'short',
    });
    expect(result.success).toBe(false);
  });
});
