import type {
  Diner,
  OpeningHours,
  Reservation,
  RestaurantWithHours,
  Table,
  Weekday,
} from '@rrc/shared';
import { newId } from './ids.ts';
import { migrate, openDatabase, type Database } from './index.ts';

// Fixtures for unit tests. Each test file gets its own in-memory database,
// so tests never share state and never touch .data/rrc.db.

export function createTestDatabase(): Database {
  const db = openDatabase(':memory:');
  migrate(db);
  return db;
}

const ALL_WEEK: Weekday[] = [0, 1, 2, 3, 4, 5, 6];

export function insertRestaurant(
  db: Database,
  overrides: Partial<RestaurantWithHours> = {},
): RestaurantWithHours {
  const restaurant: RestaurantWithHours = {
    id: 'test-bistro',
    name: 'Test Bistro',
    cuisine: 'Bistro',
    neighborhood: 'Downtown',
    city: 'Chicago',
    timeZone: 'America/Chicago',
    phone: '(312) 555-0100',
    slotMinutes: 30,
    seatingMinutes: 90,
    hours: ALL_WEEK.map((weekday): OpeningHours => ({ weekday, opens: '17:00', closes: '22:00' })),
    ...overrides,
  };
  db.prepare(
    `INSERT INTO restaurants (id, name, cuisine, neighborhood, city, time_zone, phone, slot_minutes, seating_minutes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    restaurant.id,
    restaurant.name,
    restaurant.cuisine,
    restaurant.neighborhood,
    restaurant.city,
    restaurant.timeZone,
    restaurant.phone,
    restaurant.slotMinutes,
    restaurant.seatingMinutes,
  );
  const insertHours = db.prepare(
    'INSERT INTO opening_hours (restaurant_id, weekday, opens, closes) VALUES (?, ?, ?, ?)',
  );
  for (const hours of restaurant.hours) {
    insertHours.run(restaurant.id, hours.weekday, hours.opens, hours.closes);
  }
  return restaurant;
}

/** `seats[i]` is the Seats of table i; tables beyond it get the default of 4. */
export function insertTables(
  db: Database,
  restaurantId: string,
  count: number,
  seats: number[] = [],
): Table[] {
  if (seats.length > count) throw new Error(`${seats.length} seats given for ${count} tables`);
  const insert = db.prepare(
    'INSERT INTO dining_tables (id, restaurant_id, label, seats) VALUES (?, ?, ?, ?)',
  );
  return Array.from({ length: count }, (_, i) => {
    const table: Table = {
      id: `${restaurantId}-t${i + 1}`,
      restaurantId,
      label: `T${i + 1}`,
      seats: seats[i] ?? 4,
    };
    insert.run(table.id, table.restaurantId, table.label, table.seats);
    return table;
  });
}

export function insertDiner(
  db: Database,
  overrides: Partial<Diner> & { passwordHash?: string } = {},
): Diner {
  const diner: Diner = {
    id: newId('din'),
    email: `diner-${Math.random().toString(36).slice(2, 8)}@example.com`,
    name: 'Test Diner',
    phone: null,
    createdAt: new Date().toISOString(),
    ...overrides,
  };
  db.prepare(
    'INSERT INTO diners (id, email, name, phone, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(
    diner.id,
    diner.email,
    diner.name,
    diner.phone,
    overrides.passwordHash ?? 'test-no-login',
    diner.createdAt,
  );
  return diner;
}

export function insertReservation(
  db: Database,
  fields: Pick<Reservation, 'restaurantId' | 'tableId' | 'dinerId' | 'startsAt' | 'endsAt'> &
    Partial<Reservation>,
): Reservation {
  const reservation: Reservation = {
    id: newId('rsv'),
    partySize: 2,
    status: 'confirmed',
    specialRequests: null,
    createdAt: new Date().toISOString(),
    canceledAt: null,
    cancellationReason: null,
    ...fields,
  };
  db.prepare(
    `INSERT INTO reservations (id, restaurant_id, table_id, diner_id, party_size, starts_at, ends_at, status, special_requests, created_at, canceled_at, cancellation_reason)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
    reservation.canceledAt,
    reservation.cancellationReason,
  );
  return reservation;
}
