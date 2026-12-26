import type { Database } from '@rrc/db';
import type { Availability, RestaurantWithHours, TimeSlot } from '@rrc/shared';
import { tableFits } from '@rrc/shared';
import { listBookedRanges } from './data/reservations.data.ts';
import { listTables } from './data/tables.data.ts';
import { generateSlotTimes } from './slots.ts';

/**
 * Which seatings on `date` still have at least one open table that fits the party.
 * A table is taken for a slot if any non-cancelled reservation overlaps it.
 * Slots that have already started are left out.
 */
export function findAvailability(
  db: Database,
  restaurant: RestaurantWithHours,
  date: string,
  partySize: number,
  now: Date,
): Availability {
  const tables = listTables(db, restaurant.id);
  const maxPartySize = Math.max(0, ...tables.map((table) => table.seats));
  const result = {
    restaurantId: restaurant.id,
    date,
    timeZone: restaurant.timeZone,
    partySize,
    maxPartySize,
  };

  const slotTimes = generateSlotTimes(restaurant, date);
  if (slotTimes.length === 0) return { ...result, closed: true, slots: [] };
  // A Large party fits no Table, so there is nothing to look up.
  if (partySize > maxPartySize) return { ...result, closed: false, slots: [] };

  const booked = listBookedRanges(
    db,
    restaurant.id,
    slotTimes[0]!.startsAt,
    slotTimes[slotTimes.length - 1]!.endsAt,
  );

  const slots: TimeSlot[] = [];
  for (const slot of slotTimes) {
    if (slot.startsAt <= now.toISOString()) continue;
    const taken = new Set(
      booked
        .filter((range) => range.startsAt < slot.endsAt && range.endsAt > slot.startsAt)
        .map((range) => range.tableId),
    );
    const tablesOpen = tables.filter(
      (table) => tableFits(table, partySize) && !taken.has(table.id),
    ).length;
    if (tablesOpen > 0) slots.push({ ...slot, tablesOpen });
  }

  return { ...result, closed: false, slots };
}
