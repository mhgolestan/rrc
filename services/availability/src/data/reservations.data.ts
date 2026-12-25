import type { Database } from '@rrc/db';

export type BookedRange = {
  tableId: string;
  startsAt: string;
  endsAt: string;
};

/**
 * Time ranges where tables at a restaurant are held, overlapping [from, to).
 * Read-only: the reservations service owns writes to this table.
 */
export function listBookedRanges(
  db: Database,
  restaurantId: string,
  from: string,
  to: string,
): BookedRange[] {
  const rows = db
    .prepare(
      `SELECT table_id, starts_at, ends_at FROM reservations
        WHERE restaurant_id = ? AND status != 'cancelled' AND starts_at < ? AND ends_at > ?`,
    )
    .all(restaurantId, to, from) as { table_id: string; starts_at: string; ends_at: string }[];
  return rows.map((row) => ({
    tableId: row.table_id,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
  }));
}
