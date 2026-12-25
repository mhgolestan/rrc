import type { Database } from '@rrc/db';
import type { OpeningHours, Weekday } from '@rrc/shared';

// The reservations service only reads restaurants. The availability service owns them.

export type BookableRestaurant = {
  id: string;
  name: string;
  timeZone: string;
  seatingMinutes: number;
  hours: OpeningHours[];
};

export function findRestaurantForBooking(db: Database, id: string): BookableRestaurant | undefined {
  const row = db
    .prepare('SELECT id, name, time_zone, seating_minutes FROM restaurants WHERE id = ?')
    .get(id) as
    { id: string; name: string; time_zone: string; seating_minutes: number } | undefined;
  if (!row) return undefined;
  const hours = db
    .prepare('SELECT weekday, opens, closes FROM opening_hours WHERE restaurant_id = ?')
    .all(id) as { weekday: number; opens: string; closes: string }[];
  return {
    id: row.id,
    name: row.name,
    timeZone: row.time_zone,
    seatingMinutes: row.seating_minutes,
    hours: hours.map((h) => ({ weekday: h.weekday as Weekday, opens: h.opens, closes: h.closes })),
  };
}
