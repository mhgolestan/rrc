import type { Weekday } from './types.ts';

// RRC stores and sends every instant in UTC. A restaurant's local time only exists
// at the edges: when a diner picks "7:00 PM" in the restaurant's time zone, and when
// a time is shown on screen. These helpers are the sanctioned way across that edge.
// They use Intl, so they work the same in Node and in the browser and follow DST.

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function partsFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      weekday: 'short',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatterCache.set(timeZone, formatter);
  }
  return formatter;
}

function rawParts(instant: Date, timeZone: string): Record<string, string> {
  const parts: Record<string, string> = {};
  for (const part of partsFormatter(timeZone).formatToParts(instant)) {
    parts[part.type] = part.value;
  }
  return parts;
}

export type ZonedParts = {
  /** YYYY-MM-DD */
  date: string;
  /** HH:MM, 24-hour */
  time: string;
  weekday: Weekday;
};

/** A UTC instant as the wall-clock date and time in `timeZone`. */
export function utcToZonedParts(instant: Date | string, timeZone: string): ZonedParts {
  const parts = rawParts(new Date(instant), timeZone);
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
    weekday: WEEKDAY_NAMES.indexOf(parts.weekday ?? '') as Weekday,
  };
}

/** Minutes `timeZone` is ahead of UTC at `instant`. New York in January is -300. */
export function timeZoneOffsetMinutes(instant: Date, timeZone: string): number {
  const parts = rawParts(instant, timeZone);
  const wallClockAsUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second),
  );
  const instantToTheSecond = Math.floor(instant.getTime() / 1000) * 1000;
  return Math.round((wallClockAsUtc - instantToTheSecond) / 60_000);
}

/** A wall-clock date and time in `timeZone` as a UTC instant. Handles DST changes. */
export function zonedTimeToUtc(date: string, time: string, timeZone: string): Date {
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  const wallClockAsUtc = Date.UTC(year!, month! - 1, day!, hour!, minute!);

  // Guess with the offset at the wall-clock time read as UTC, then check the guess.
  // If a DST change sits between the two, the second offset is the right one.
  const firstOffset = timeZoneOffsetMinutes(new Date(wallClockAsUtc), timeZone);
  const guess = wallClockAsUtc - firstOffset * 60_000;
  const secondOffset = timeZoneOffsetMinutes(new Date(guess), timeZone);
  return new Date(wallClockAsUtc - secondOffset * 60_000);
}

/** Today's calendar date in the restaurant's time zone. */
export function restaurantToday(timeZone: string, now: Date = new Date()): string {
  return utcToZonedParts(now, timeZone).date;
}

export type DisplayStyle = 'time' | 'date' | 'datetime';

const DISPLAY_OPTIONS: Record<DisplayStyle, Intl.DateTimeFormatOptions> = {
  time: { hour: 'numeric', minute: '2-digit' },
  date: { weekday: 'long', month: 'long', day: 'numeric' },
  datetime: {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  },
};

/** Format a UTC instant for people, in the restaurant's time zone. */
export function formatInRestaurantTime(
  instant: Date | string,
  timeZone: string,
  style: DisplayStyle = 'datetime',
  locale = 'en-US',
): string {
  return new Intl.DateTimeFormat(locale, { ...DISPLAY_OPTIONS[style], timeZone }).format(
    new Date(instant),
  );
}

// ---- calendar and clock arithmetic (no time zones involved) ----

/** Day of the week for a YYYY-MM-DD calendar date. */
export function weekdayOf(date: string): Weekday {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year!, month! - 1, day!)).getUTCDay() as Weekday;
}

export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year!, month! - 1, day! + days)).toISOString().slice(0, 10);
}

export function addMinutes(instant: Date | string, minutes: number): string {
  return new Date(new Date(instant).getTime() + minutes * 60_000).toISOString();
}

/** '19:30' -> 1170 */
export function minutesSinceMidnight(time: string): number {
  const [hour, minute] = time.split(':').map(Number);
  return hour! * 60 + minute!;
}

/** 1170 -> '19:30' */
export function clockTime(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}
