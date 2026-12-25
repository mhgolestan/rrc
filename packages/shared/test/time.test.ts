import { describe, expect, it } from 'vitest';
import {
  addDays,
  clockTime,
  formatInRestaurantTime,
  minutesSinceMidnight,
  restaurantToday,
  timeZoneOffsetMinutes,
  utcToZonedParts,
  weekdayOf,
  zonedTimeToUtc,
} from '../src/time.ts';

describe('zonedTimeToUtc', () => {
  it('converts a New York evening in winter (UTC-5)', () => {
    expect(zonedTimeToUtc('2026-12-04', '19:00', 'America/New_York').toISOString()).toBe(
      '2026-12-05T00:00:00.000Z',
    );
  });

  it('converts a New York evening in summer (UTC-4)', () => {
    expect(zonedTimeToUtc('2027-06-11', '19:00', 'America/New_York').toISOString()).toBe(
      '2027-06-11T23:00:00.000Z',
    );
  });

  it('converts a Paris evening in winter (UTC+1)', () => {
    expect(zonedTimeToUtc('2026-12-04', '19:00', 'Europe/Paris').toISOString()).toBe(
      '2026-12-04T18:00:00.000Z',
    );
  });

  it('uses the offset on the date itself, not today', () => {
    // The day after US clocks go back
    expect(zonedTimeToUtc('2026-11-02', '18:00', 'America/Chicago').toISOString()).toBe(
      '2026-11-03T00:00:00.000Z',
    );
  });
});

describe('utcToZonedParts', () => {
  it('returns the local date, time and weekday', () => {
    expect(utcToZonedParts('2026-12-05T00:00:00.000Z', 'America/New_York')).toEqual({
      date: '2026-12-04',
      time: '19:00',
      weekday: 5,
    });
  });

  it('round-trips with zonedTimeToUtc', () => {
    const instant = zonedTimeToUtc('2027-03-14', '20:15', 'America/Denver');
    expect(utcToZonedParts(instant, 'America/Denver')).toMatchObject({
      date: '2027-03-14',
      time: '20:15',
    });
  });
});

describe('timeZoneOffsetMinutes', () => {
  it('knows standard and daylight time', () => {
    expect(timeZoneOffsetMinutes(new Date('2026-12-01T12:00:00Z'), 'America/Chicago')).toBe(-360);
    expect(timeZoneOffsetMinutes(new Date('2026-07-01T12:00:00Z'), 'America/Chicago')).toBe(-300);
  });
});

describe('restaurantToday', () => {
  it('can be a different date than UTC', () => {
    const lateEveningInLA = new Date('2026-12-05T06:30:00Z');
    expect(restaurantToday('America/Los_Angeles', lateEveningInLA)).toBe('2026-12-04');
    expect(restaurantToday('Europe/Paris', lateEveningInLA)).toBe('2026-12-05');
  });
});

describe('formatInRestaurantTime', () => {
  it('formats in the restaurant time zone, not the machine one', () => {
    expect(formatInRestaurantTime('2026-12-04T18:00:00.000Z', 'Europe/Paris', 'time')).toBe(
      '7:00 PM',
    );
    expect(formatInRestaurantTime('2026-12-05T00:00:00.000Z', 'America/New_York', 'date')).toBe(
      'Friday, December 4',
    );
  });
});

describe('calendar helpers', () => {
  it('adds days across month ends', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
  });

  it('finds the weekday of a date', () => {
    expect(weekdayOf('2026-12-04')).toBe(5);
  });

  it('converts clock times both ways', () => {
    expect(minutesSinceMidnight('19:30')).toBe(1170);
    expect(clockTime(1170)).toBe('19:30');
  });
});
