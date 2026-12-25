import type { RestaurantWithHours } from '@rrc/shared';
import { describe, expect, it } from 'vitest';
import { generateSlotTimes, hoursOn } from '../src/slots.ts';

const restaurant: RestaurantWithHours = {
  id: 'test-bistro',
  name: 'Test Bistro',
  cuisine: 'Bistro',
  neighborhood: 'Downtown',
  city: 'Chicago',
  timeZone: 'America/Chicago',
  phone: '(312) 555-0100',
  slotMinutes: 30,
  seatingMinutes: 90,
  hours: [
    { weekday: 0, opens: '01:00', closes: '05:00' },
    { weekday: 5, opens: '17:00', closes: '22:00' },
  ],
};

describe('hoursOn', () => {
  it('returns undefined on a day with no hours', () => {
    expect(hoursOn(restaurant, '2026-12-03')).toBeUndefined();
  });
});

describe('generateSlotTimes', () => {
  it('starts at opening and stops a full seating before closing', () => {
    const slots = generateSlotTimes(restaurant, '2026-12-04');
    expect(slots).toHaveLength(8);
    expect(slots[0]).toEqual({
      startsAt: '2026-12-04T23:00:00.000Z',
      endsAt: '2026-12-05T00:30:00.000Z',
    });
    expect(slots.at(-1)?.startsAt).toBe('2026-12-05T02:30:00.000Z');
  });

  it('returns nothing on a closed day', () => {
    expect(generateSlotTimes(restaurant, '2026-12-03')).toEqual([]);
  });

  it('keeps local times steady across the fall DST change', () => {
    // Sunday 1 November 2026: Chicago goes from UTC-5 to UTC-6 at 2:00 AM local.
    // Local slots stay 30 minutes apart, so 1:30 to 2:00 is 90 minutes in UTC.
    const slots = generateSlotTimes(restaurant, '2026-11-01');
    expect(slots.map((slot) => slot.startsAt)).toEqual([
      '2026-11-01T06:00:00.000Z',
      '2026-11-01T06:30:00.000Z',
      '2026-11-01T08:00:00.000Z',
      '2026-11-01T08:30:00.000Z',
      '2026-11-01T09:00:00.000Z',
      '2026-11-01T09:30:00.000Z',
    ]);
  });
});
