import type { Database } from '@rrc/db';
import type { OpeningHours, Restaurant, RestaurantWithHours, Weekday } from '@rrc/shared';

type RestaurantRow = {
  id: string;
  name: string;
  cuisine: string;
  neighborhood: string;
  city: string;
  time_zone: string;
  phone: string;
  slot_minutes: number;
  seating_minutes: number;
};

function toRestaurant(row: RestaurantRow): Restaurant {
  return {
    id: row.id,
    name: row.name,
    cuisine: row.cuisine,
    neighborhood: row.neighborhood,
    city: row.city,
    timeZone: row.time_zone,
    phone: row.phone,
    slotMinutes: row.slot_minutes,
    seatingMinutes: row.seating_minutes,
  };
}

export function listRestaurants(db: Database, filter: { city?: string } = {}): Restaurant[] {
  const rows = filter.city
    ? db
        .prepare('SELECT * FROM restaurants WHERE city = ? COLLATE NOCASE ORDER BY name')
        .all(filter.city)
    : db.prepare('SELECT * FROM restaurants ORDER BY name').all();
  return (rows as RestaurantRow[]).map(toRestaurant);
}

export function findRestaurant(db: Database, id: string): RestaurantWithHours | undefined {
  const row = db.prepare('SELECT * FROM restaurants WHERE id = ?').get(id) as
    RestaurantRow | undefined;
  if (!row) return undefined;
  const hours = db
    .prepare(
      'SELECT weekday, opens, closes FROM opening_hours WHERE restaurant_id = ? ORDER BY weekday',
    )
    .all(id) as { weekday: number; opens: string; closes: string }[];
  return {
    ...toRestaurant(row),
    hours: hours.map((h): OpeningHours => ({
      weekday: h.weekday as Weekday,
      opens: h.opens,
      closes: h.closes,
    })),
  };
}
