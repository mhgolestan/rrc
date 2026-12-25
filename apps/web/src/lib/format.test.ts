import { describe, expect, it } from 'vitest';
import {
  formatCalendarDate,
  formatClock,
  formatReservationDate,
  formatSlotTime,
  partyLabel,
} from './format.ts';

describe('formatSlotTime', () => {
  it("shows the time in the restaurant's zone", () => {
    expect(formatSlotTime('2026-12-04T18:00:00.000Z', 'Europe/Paris')).toBe('7:00 PM');
    expect(formatSlotTime('2026-12-05T01:00:00.000Z', 'America/Chicago')).toBe('7:00 PM');
  });
});

describe('formatReservationDate', () => {
  it('uses the local date, which can differ from the UTC date', () => {
    expect(formatReservationDate('2026-12-05T01:00:00.000Z', 'America/Chicago')).toBe(
      'Friday, December 4',
    );
  });
});

describe('formatCalendarDate', () => {
  it('formats a bare date without shifting it', () => {
    expect(formatCalendarDate('2026-12-04')).toBe('Friday, December 4');
  });
});

describe('formatClock', () => {
  it('turns 24-hour opening hours into 12-hour times', () => {
    expect(formatClock('17:30')).toBe('5:30 PM');
    expect(formatClock('00:15')).toBe('12:15 AM');
    expect(formatClock('12:00')).toBe('12:00 PM');
  });
});

describe('partyLabel', () => {
  it('pluralizes guests', () => {
    expect(partyLabel(1)).toBe('1 guest');
    expect(partyLabel(4)).toBe('4 guests');
  });
});
