import { formatInRestaurantTime, type Diner, type ReservationDetail } from '@rrc/shared';

// Confirmation messages. Locally they're only logged; in production the provider
// behind NOTIFY_API_KEY sends them as email or SMS.

export type Notifier = {
  reservationConfirmed(detail: ReservationDetail, diner: Diner): void;
};

export function createNotifier(apiKey: string): Notifier {
  const keyHint = `${apiKey.slice(0, 8)}...`;
  return {
    reservationConfirmed(detail, diner) {
      console.info(`[notify ${keyHint}] to ${diner.email}: ${confirmationText(detail)}`);
    },
  };
}

/** Does nothing. For tests. */
export const silentNotifier: Notifier = { reservationConfirmed() {} };

export function confirmationText(detail: ReservationDetail): string {
  const when = describeReservationTime(detail.startsAt, detail.restaurant.timeZone);
  const guests = detail.partySize === 1 ? '1 guest' : `${detail.partySize} guests`;
  return `You're booked at ${detail.restaurant.name} for ${guests}, ${when}.`;
}

/** "Fri, Dec 4, 7:00 PM" in the restaurant's own time zone */
export function describeReservationTime(startsAt: string, timeZone: string): string {
  return formatInRestaurantTime(startsAt, timeZone, 'datetime');
}
