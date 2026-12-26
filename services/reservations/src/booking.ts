import { transaction, type Database } from '@rrc/db';
import {
  addMinutes,
  minutesSinceMidnight,
  smallestFittingTable,
  tableFits,
  utcToZonedParts,
  type CreateReservationBody,
  type Reservation,
} from '@rrc/shared';
import { findRestaurantForBooking, type BookableRestaurant } from './data/restaurants.data.ts';
import { insertReservation } from './data/reservations.data.ts';
import { largestTableSeats, listFreeTables } from './data/tables.data.ts';
import { HttpError } from './http.ts';

export type BookingRequest = CreateReservationBody & { dinerId: string };

/**
 * Book the smallest free table that fits the party at the requested time.
 * The check and the insert share one write transaction, so two diners can't get the same table.
 */
export function bookTable(db: Database, request: BookingRequest, now: Date): Reservation {
  const restaurant = findRestaurantForBooking(db, request.restaurantId);
  if (!restaurant) {
    throw new HttpError('RESTAURANT_NOT_FOUND', `No restaurant with id ${request.restaurantId}.`);
  }

  // A Large party can't be fixed by another time, so say so before any time check
  const maxPartySize = largestTableSeats(db, restaurant.id);
  if (!tableFits({ seats: maxPartySize }, request.partySize)) {
    throw new HttpError(
      'PARTY_TOO_LARGE',
      `We can't seat a party of ${request.partySize} online. Please call ${restaurant.name} to book.`,
      { maxPartySize },
    );
  }

  // Normalize to Date#toISOString() so stored times compare correctly as text
  const startsAt = new Date(request.startsAt).toISOString();
  if (startsAt <= now.toISOString()) {
    throw new HttpError('SLOT_IN_PAST', 'That time has already started. Pick a later time.');
  }
  assertDuringOpeningHours(restaurant, startsAt);
  const endsAt = addMinutes(startsAt, restaurant.seatingMinutes);

  return transaction(db, () => {
    const table = smallestFittingTable(
      listFreeTables(db, restaurant.id, startsAt, endsAt),
      request.partySize,
    );
    if (!table) {
      throw new HttpError(
        'SLOT_UNAVAILABLE',
        'No table is free for your party at that time. Try another time.',
      );
    }
    return insertReservation(db, {
      restaurantId: restaurant.id,
      tableId: table.id,
      dinerId: request.dinerId,
      partySize: request.partySize,
      specialRequests: request.specialRequests,
      startsAt,
      endsAt,
      createdAt: now.toISOString(),
    });
  });
}

/** The seating has to start and finish inside the restaurant's local opening hours. */
function assertDuringOpeningHours(restaurant: BookableRestaurant, startsAt: string): void {
  const local = utcToZonedParts(startsAt, restaurant.timeZone);
  const hours = restaurant.hours.find((h) => h.weekday === local.weekday);
  const start = minutesSinceMidnight(local.time);
  if (
    !hours ||
    start < minutesSinceMidnight(hours.opens) ||
    start + restaurant.seatingMinutes > minutesSinceMidnight(hours.closes)
  ) {
    throw new HttpError('RESTAURANT_CLOSED', `${restaurant.name} isn't seating at that time.`);
  }
}
