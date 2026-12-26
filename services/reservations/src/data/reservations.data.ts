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
  special_requests: string | null;
  created_at: string;
  canceled_at: string | null;
  cancellation_reason: string | null;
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
    specialRequests: row.special_requests,
    createdAt: row.created_at,
    canceledAt: row.canceled_at,
    cancellationReason: row.cancellation_reason,
  };
}

export function insertReservation(
  db: Database,
  fields: Omit<Reservation, 'id' | 'status' | 'canceledAt' | 'cancellationReason'>,
): Reservation {
  const reservation: Reservation = {
    id: newId('rsv'),
    status: 'confirmed',
    canceledAt: null,
    cancellationReason: null,
    ...fields,
  };
  db.prepare(
    `INSERT INTO reservations (id, restaurant_id, table_id, diner_id, party_size, starts_at, ends_at, status, special_requests, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    reservation.id,
    reservation.restaurantId,
    reservation.tableId,
    reservation.dinerId,
    reservation.partySize,
    reservation.startsAt,
    reservation.endsAt,
    reservation.status,
    reservation.specialRequests,
    reservation.createdAt,
  );
  return reservation;
}

type DetailRow = ReservationRow & {
  table_label: string;
  restaurant_name: string;
  neighborhood: string;
  city: string;
  time_zone: string;
  phone: string;
};

const DETAIL_SELECT = `SELECT r.*, t.label AS table_label,
              s.name AS restaurant_name, s.neighborhood, s.city, s.time_zone, s.phone
         FROM reservations r
         JOIN dining_tables t ON t.id = r.table_id
         JOIN restaurants s ON s.id = r.restaurant_id`;

function toDetail(row: DetailRow): ReservationDetail {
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

export function findReservationDetail(db: Database, id: string): ReservationDetail | undefined {
  const row = db.prepare(`${DETAIL_SELECT} WHERE r.id = ?`).get(id) as DetailRow | undefined;
  return row && toDetail(row);
}

/** Confirmed reservations that start at or after `nowIso`, soonest first. */
export function listUpcomingReservations(
  db: Database,
  dinerId: string,
  nowIso: string,
): ReservationDetail[] {
  const rows = db
    .prepare(
      `${DETAIL_SELECT} WHERE r.diner_id = ? AND r.status = 'confirmed' AND r.starts_at >= ?
        ORDER BY r.starts_at`,
    )
    .all(dinerId, nowIso) as DetailRow[];
  return rows.map(toDetail);
}

/** Marks a confirmed reservation cancelled. Returns false if it was not confirmed. */
export function cancelReservation(
  db: Database,
  id: string,
  canceledAt: string,
  reason: string,
): boolean {
  const result = db
    .prepare(
      `UPDATE reservations SET status = 'cancelled', canceled_at = ?, cancellation_reason = ?
        WHERE id = ? AND status = 'confirmed'`,
    )
    .run(canceledAt, reason, id);
  return result.changes > 0;
}
