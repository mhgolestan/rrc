import type { Database } from '@rrc/db';
import type { Table } from '@rrc/shared';

/** The first table at the restaurant with no live reservation overlapping [startsAt, endsAt). */
export function findFreeTable(
  db: Database,
  restaurantId: string,
  startsAt: string,
  endsAt: string,
): Table | undefined {
  const row = db
    .prepare(
      `SELECT t.id, t.restaurant_id, t.label
         FROM dining_tables t
        WHERE t.restaurant_id = ?
          AND NOT EXISTS (
            SELECT 1 FROM reservations r
             WHERE r.table_id = t.id
               AND r.status != 'cancelled'
               AND r.starts_at < ?
               AND r.ends_at > ?
          )
        ORDER BY t.id
        LIMIT 1`,
    )
    .get(restaurantId, endsAt, startsAt) as
    { id: string; restaurant_id: string; label: string } | undefined;
  return row && { id: row.id, restaurantId: row.restaurant_id, label: row.label };
}
