import { newId, type Database } from '@rrc/db';
import type { Reservation, ReservationDetail, ReservationStatus } from '@rrc/shared';

type ReservationRow = {
  id: string;
  restaurant_id: string;
  table_id: string;
  diner_id: string;
  party_size: number;
  starts_at: string;
  ends_at: string;
  status: ReservationStatus;
  created_at: string;
};

function toReservation(row: ReservationRow): Reservation {
  return {
    id: row.id,
    restaurantId: row.restaurant_id,
    tableId: row.table_id,
    dinerId: row.diner_id,
    partySize: row.party_size,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    status: row.status,
    createdAt: row.created_at,
  };
}

export function insertReservation(
  db: Database,
  fields: Omit<Reservation, 'id' | 'status'>,
): Reservation {
  const reservation: Reservation = { id: newId('rsv'), status: 'confirmed', ...fields };
  db.prepare(
    `INSERT INTO reservations (id, restaurant_id, table_id, diner_id, party_size, starts_at, ends_at, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    reservation.id,
    reservation.restaurantId,
    reservation.tableId,
    reservation.dinerId,
    reservation.partySize,
    reservation.startsAt,
    reservation.endsAt,
    reservation.status,
    reservation.createdAt,
  );
  return reservation;
}

export function findReservationDetail(db: Database, id: string): ReservationDetail | undefined {
  const row = db
    .prepare(
      `SELECT r.*, t.label AS table_label,
              s.name AS restaurant_name, s.neighborhood, s.city, s.time_zone, s.phone
         FROM reservations r
         JOIN dining_tables t ON t.id = r.table_id
         JOIN restaurants s ON s.id = r.restaurant_id
        WHERE r.id = ?`,
    )
    .get(id) as
    | (ReservationRow & {
        table_label: string;
        restaurant_name: string;
        neighborhood: string;
        city: string;
        time_zone: string;
        phone: string;
      })
    | undefined;
  if (!row) return undefined;
  return {
    ...toReservation(row),
    tableLabel: row.table_label,
    restaurant: {
      id: row.restaurant_id,
      name: row.restaurant_name,
      neighborhood: row.neighborhood,
      city: row.city,
      timeZone: row.time_zone,
      phone: row.phone,
    },
  };
}
