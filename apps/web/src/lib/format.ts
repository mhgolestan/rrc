import { formatInRestaurantTime } from '@rrc/shared';

// Display formatting. Times from the API are UTC; every function that shows a time
// takes the restaurant's time zone, so a Paris booking reads in Paris time wherever
// the diner happens to be.

/** "7:00 PM" */
export function formatSlotTime(startsAt: string, timeZone: string): string {
  return formatInRestaurantTime(startsAt, timeZone, 'time');
}

/** "Friday, December 4" */
export function formatReservationDate(startsAt: string, timeZone: string): string {
  return formatInRestaurantTime(startsAt, timeZone, 'date');
}

/** "7:00 PM", or "7:00 PM Paris time" when the restaurant is in another zone than the diner */
export function formatReservationTime(startsAt: string, timeZone: string): string {
  const time = formatSlotTime(startsAt, timeZone);
  const viewerZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (viewerZone === timeZone) return time;
  const place = timeZone.split('/').pop()?.replaceAll('_', ' ');
  return place ? `${time} ${place} time` : time;
}

/** A calendar date with no time attached: "2026-12-04" -> "Friday, December 4" */
export function formatCalendarDate(date: string): string {
  return formatInRestaurantTime(`${date}T12:00:00.000Z`, 'UTC', 'date');
}

/** A wall-clock time from opening hours: "17:30" -> "5:30 PM" */
export function formatClock(time: string): string {
  const [hour, minute] = time.split(':').map(Number);
  const suffix = hour! >= 12 ? 'PM' : 'AM';
  const hour12 = hour! % 12 === 0 ? 12 : hour! % 12;
  return `${hour12}:${String(minute).padStart(2, '0')} ${suffix}`;
}

export function partyLabel(partySize: number): string {
  return partySize === 1 ? '1 guest' : `${partySize} guests`;
}

export const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
