import {
  addDays,
  addMinutes,
  clockTime,
  minutesSinceMidnight,
  restaurantToday,
  weekdayOf,
  zonedTimeToUtc,
  type ReservationStatus,
  type Weekday,
} from '@rrc/shared';
import { newId } from './ids.ts';
import { transaction, type Database } from './index.ts';

// Demo data: six restaurants in five time zones, a demo diner you can log in as,
// and three weeks of reservations around today so availability looks lived-in.

export const DEMO_DINER = {
  id: 'din_DEMO000001',
  email: 'user+1@example.com',
  password: 'reservations-demo',
  name: 'User 1',
  phone: '(617) 555-0199',
} as const;

// scrypt hash of DEMO_DINER.password, in the format passwords.ts writes
const DEMO_PASSWORD_HASH =
  'scrypt$16384$8$1$Wl/MqKNMqO3LZkau/fFAvA==$P3ZVfk296w4mp5AO8iZEO1DvJdlJvsPytLc0RIASsfx25Bqq25MRWjXuE6kpD60X/9m8KLh4tKPHLKMlAkaoGQ==';

type Hours = [opens: string, closes: string];

type SeedRestaurant = {
  id: string;
  name: string;
  cuisine: string;
  neighborhood: string;
  city: string;
  timeZone: string;
  phone: string;
  slotMinutes: number;
  seatingMinutes: number;
  tableCount: number;
  /** Keyed by weekday, 0 = Sunday. A missing day means closed. */
  hours: Partial<Record<Weekday, Hours>>;
};

const everyDay = (hours: Hours): Partial<Record<Weekday, Hours>> =>
  Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((day) => [day, hours]));

export const SEED_RESTAURANTS: SeedRestaurant[] = [
  {
    id: 'restaurant-1',
    name: 'Restaurant 1',
    cuisine: 'Seafood',
    neighborhood: 'Seaport',
    city: 'Boston',
    timeZone: 'America/New_York',
    phone: '(617) 555-0142',
    slotMinutes: 15,
    seatingMinutes: 90,
    tableCount: 8,
    hours: {
      0: ['16:00', '21:00'],
      2: ['17:00', '22:00'],
      3: ['17:00', '22:00'],
      4: ['17:00', '22:00'],
      5: ['17:00', '23:00'],
      6: ['17:00', '23:00'],
    },
  },
  {
    id: 'restaurant-2',
    name: 'Restaurant 2',
    cuisine: 'Wood-fired grill',
    neighborhood: 'West Loop',
    city: 'Chicago',
    timeZone: 'America/Chicago',
    phone: '(312) 555-0187',
    slotMinutes: 15,
    seatingMinutes: 90,
    tableCount: 10,
    hours: everyDay(['16:30', '23:00']),
  },
  {
    id: 'restaurant-3',
    name: 'Restaurant 3',
    cuisine: 'Mediterranean',
    neighborhood: 'Carroll Gardens',
    city: 'Brooklyn',
    timeZone: 'America/New_York',
    phone: '(718) 555-0119',
    slotMinutes: 30,
    seatingMinutes: 90,
    tableCount: 6,
    hours: {
      0: ['17:00', '21:30'],
      1: ['17:30', '22:00'],
      3: ['17:30', '22:00'],
      4: ['17:30', '22:00'],
      5: ['17:30', '23:00'],
      6: ['17:30', '23:00'],
    },
  },
  {
    id: 'restaurant-4',
    name: 'Restaurant 4',
    cuisine: 'New American',
    neighborhood: 'LoHi',
    city: 'Denver',
    timeZone: 'America/Denver',
    phone: '(720) 555-0163',
    slotMinutes: 15,
    seatingMinutes: 90,
    tableCount: 9,
    hours: {
      0: ['10:00', '14:30'],
      1: ['17:00', '22:00'],
      2: ['17:00', '22:00'],
      3: ['17:00', '22:00'],
      4: ['17:00', '22:00'],
      5: ['17:00', '22:30'],
      6: ['17:00', '22:30'],
    },
  },
  {
    id: 'restaurant-5',
    name: 'Restaurant 5',
    cuisine: 'Japanese',
    neighborhood: 'Mission',
    city: 'San Francisco',
    timeZone: 'America/Los_Angeles',
    phone: '(415) 555-0128',
    slotMinutes: 30,
    seatingMinutes: 120,
    tableCount: 5,
    hours: {
      2: ['18:00', '22:30'],
      3: ['18:00', '22:30'],
      4: ['18:00', '22:30'],
      5: ['18:00', '23:00'],
      6: ['18:00', '23:00'],
    },
  },
  {
    id: 'restaurant-6',
    name: 'Restaurant 6',
    cuisine: 'French bistro',
    neighborhood: 'Le Marais',
    city: 'Paris',
    timeZone: 'Europe/Paris',
    phone: '+33 1 99 00 41 77',
    slotMinutes: 15,
    seatingMinutes: 90,
    tableCount: 7,
    hours: {
      1: ['19:00', '23:30'],
      2: ['19:00', '23:30'],
      3: ['19:00', '23:30'],
      4: ['19:00', '23:30'],
      5: ['19:00', '23:30'],
      6: ['19:00', '23:30'],
    },
  },
];

/** Seats cycle through this mix, so every restaurant gets small, medium and large tables. */
const SEED_TABLE_SEATS = [2, 4, 2, 4, 6, 4, 8, 2, 4, 6];

const OTHER_DINERS = [
  {
    id: 'din_SEED000002',
    name: 'user 2',
    email: 'user+2@example.com',
    phone: '(312) 555-0110',
  },
  { id: 'din_SEED000003', name: 'user 3', email: 'user+3@example.com', phone: null },
  {
    id: 'din_SEED000004',
    name: 'user 4',
    email: 'user+4@example.com',
    phone: '(720) 555-0135',
  },
  { id: 'din_SEED000005', name: 'user 5', email: 'user+5@example.com', phone: null },
  {
    id: 'din_SEED000006',
    name: 'user 6',
    email: 'user+6@example.com',
    phone: '(415) 555-0177',
  },
];

/** Small deterministic random number generator, so every seed looks the same. */
function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Booking = { tableId: string; startsAt: string; endsAt: string };

export type SeedSummary = {
  restaurants: number;
  tables: number;
  diners: number;
  reservations: number;
};

export type SeedOptions = {
  now?: Date;
  /** Days of reservations before and after today */
  daysBack?: number;
  daysAhead?: number;
};

/** Replace everything in the database with the demo data. */
export function seed(db: Database, options: SeedOptions = {}): SeedSummary {
  return transaction(db, () => writeSeed(db, options));
}

/**
 * Seed only if there are no restaurants yet, so `npm run dev` works on a fresh checkout.
 * The check and the seed share one transaction, so two services starting at once can't both seed.
 */
export function seedIfEmpty(db: Database, options: SeedOptions = {}): SeedSummary | null {
  return transaction(db, () => {
    const row = db.prepare('SELECT COUNT(*) AS count FROM restaurants').get();
    return Number(row?.count) > 0 ? null : writeSeed(db, options);
  });
}

function writeSeed(db: Database, options: SeedOptions): SeedSummary {
  const now = options.now ?? new Date();
  const daysBack = options.daysBack ?? 7;
  const daysAhead = options.daysAhead ?? 14;
  const random = mulberry32(20261118);

  db.exec(
    'DELETE FROM reservations; DELETE FROM diners; DELETE FROM dining_tables; DELETE FROM opening_hours; DELETE FROM restaurants;',
  );

  const insertRestaurant = db.prepare(
    `INSERT INTO restaurants (id, name, cuisine, neighborhood, city, time_zone, phone, slot_minutes, seating_minutes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const insertHours = db.prepare(
    'INSERT INTO opening_hours (restaurant_id, weekday, opens, closes) VALUES (?, ?, ?, ?)',
  );
  const insertTable = db.prepare(
    'INSERT INTO dining_tables (id, restaurant_id, label, seats) VALUES (?, ?, ?, ?)',
  );
  const insertDiner = db.prepare(
    'INSERT INTO diners (id, email, name, phone, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  );
  const insertReservation = db.prepare(
    `INSERT INTO reservations (id, restaurant_id, table_id, diner_id, party_size, starts_at, ends_at, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );

  const createdAt = addMinutes(now, -60 * 24 * 30);
  insertDiner.run(
    DEMO_DINER.id,
    DEMO_DINER.email,
    DEMO_DINER.name,
    DEMO_DINER.phone,
    DEMO_PASSWORD_HASH,
    createdAt,
  );
  for (const diner of OTHER_DINERS) {
    // Seeded diners can't log in: their hash is not a valid scrypt string.
    insertDiner.run(diner.id, diner.email, diner.name, diner.phone, 'seeded-no-login', createdAt);
  }

  let tables = 0;
  let reservations = 0;

  for (const restaurant of SEED_RESTAURANTS) {
    insertRestaurant.run(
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
    for (const [weekday, [opens, closes]] of Object.entries(restaurant.hours)) {
      insertHours.run(restaurant.id, Number(weekday), opens, closes);
    }
    const tableIds: string[] = [];
    for (let n = 1; n <= restaurant.tableCount; n++) {
      const tableId = `${restaurant.id}-t${n}`;
      insertTable.run(
        tableId,
        restaurant.id,
        `T${n}`,
        SEED_TABLE_SEATS[(n - 1) % SEED_TABLE_SEATS.length] ?? 4,
      );
      tableIds.push(tableId);
      tables++;
    }

    const booked: Booking[] = [];
    const book = (
      dinerId: string,
      date: string,
      time: string,
      partySize: number,
      status: ReservationStatus,
    ): boolean => {
      const startsAt = localSeating(date, time, restaurant.timeZone);
      const endsAt = addMinutes(startsAt, restaurant.seatingMinutes);
      const tableId = tableIds.find(
        (id) => !booked.some((b) => b.tableId === id && b.startsAt < endsAt && b.endsAt > startsAt),
      );
      if (!tableId) return false;
      booked.push({ tableId, startsAt, endsAt });
      insertReservation.run(
        newId('rsv'),
        restaurant.id,
        tableId,
        dinerId,
        partySize,
        startsAt,
        endsAt,
        status,
        addMinutes(startsAt, -60 * 24 * 6),
      );
      reservations++;
      return true;
    };

    const today = restaurantToday(restaurant.timeZone, now);

    // The demo diner's own bookings: two coming up, one already eaten.
    if (restaurant.id === 'restaurant-2')
      book(DEMO_DINER.id, addDays(today, 3), '19:00', 2, 'confirmed');
    if (restaurant.id === 'restaurant-3')
      book(DEMO_DINER.id, addDays(today, 9), '20:00', 4, 'confirmed');
    if (restaurant.id === 'restaurant-1')
      book(DEMO_DINER.id, addDays(today, -5), '18:30', 2, 'completed');

    for (let offset = -daysBack; offset <= daysAhead; offset++) {
      const date = addDays(today, offset);
      const hours = restaurant.hours[weekdayOf(date)];
      if (!hours) continue;
      const opens = minutesSinceMidnight(hours[0]);
      const lastSeating = minutesSinceMidnight(hours[1]) - restaurant.seatingMinutes;

      for (let i = 0; i < tableIds.length; i++) {
        for (const [chance, earliest] of [
          [0.45, opens],
          [0.35, opens + restaurant.seatingMinutes + 75],
        ] as const) {
          if (random() > chance) continue;
          const start = earliest + restaurant.slotMinutes * Math.floor(random() * 3);
          if (start > lastSeating) continue;
          const diner = OTHER_DINERS[Math.floor(random() * OTHER_DINERS.length)]!;
          const partySize = [2, 2, 2, 3, 4, 4, 5, 6][Math.floor(random() * 8)]!;
          const startsAt = localSeating(date, clockTime(start), restaurant.timeZone);
          const roll = random();
          const status: ReservationStatus =
            startsAt < now.toISOString()
              ? roll < 0.9
                ? 'completed'
                : roll < 0.95
                  ? 'no_show'
                  : 'cancelled'
              : roll < 0.92
                ? 'confirmed'
                : 'cancelled';
          book(diner.id, date, clockTime(start), partySize, status);
        }
      }
    }
  }

  return {
    restaurants: SEED_RESTAURANTS.length,
    tables,
    diners: OTHER_DINERS.length + 1,
    reservations,
  };
}

/** A seating at a local wall-clock time, stored as UTC. */
function localSeating(date: string, time: string, timeZone: string): string {
  return zonedTimeToUtc(date, time, timeZone).toISOString();
}
