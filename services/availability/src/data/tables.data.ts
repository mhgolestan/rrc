import type { Database } from '@rrc/db';
import type { Table } from '@rrc/shared';

export function listTables(db: Database, restaurantId: string): Table[] {
  const rows = db
    .prepare(
      'SELECT id, restaurant_id, label, seats FROM dining_tables WHERE restaurant_id = ? ORDER BY id',
    )
    .all(restaurantId) as { id: string; restaurant_id: string; label: string; seats: number }[];
  return rows.map((row) => ({
    id: row.id,
    restaurantId: row.restaurant_id,
    label: row.label,
    seats: row.seats,
  }));
}
