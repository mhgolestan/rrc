import type { ErrorCode } from './errors.ts';

// Domain types shared by the web app and both services.
// Every instant (startsAt, createdAt, ...) is a UTC ISO 8601 string ending in Z.
// Calendar dates are YYYY-MM-DD strings in the restaurant's own time zone.

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sunday

export type Restaurant = {
  id: string;
  name: string;
  cuisine: string;
  neighborhood: string;
  city: string;
  /** IANA time zone name, for example 'America/Chicago' */
  timeZone: string;
  phone: string;
  /** A seating can start every this many minutes */
  slotMinutes: number;
  /** How long a table is held for one seating */
  seatingMinutes: number;
};

export type OpeningHours = {
  weekday: Weekday;
  /** Local wall-clock time, HH:MM */
  opens: string;
  /** Local wall-clock time, HH:MM. The last seating starts seatingMinutes before this. */
  closes: string;
};

export type RestaurantWithHours = Restaurant & { hours: OpeningHours[] };

export type Table = {
  id: string;
  restaurantId: string;
  label: string;
  seats: number;
};

export type Diner = {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  createdAt: string;
};

export const RESERVATION_STATUSES = ['confirmed', 'cancelled', 'completed', 'no_show'] as const;
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];

export type Reservation = {
  id: string;
  restaurantId: string;
  tableId: string;
  dinerId: string;
  partySize: number;
  startsAt: string;
  endsAt: string;
  status: ReservationStatus;
  /** Diner's note for the restaurant, for example a high chair or an allergy */
  specialRequests: string | null;
  createdAt: string;
  /** UTC instant, null unless canceled */
  canceledAt: string | null;
  cancellationReason: string | null;
};

/** What the confirmation page needs: the reservation plus enough restaurant to display it. */
export type ReservationDetail = Reservation & {
  tableLabel: string;
  restaurant: Pick<Restaurant, 'id' | 'name' | 'neighborhood' | 'city' | 'timeZone' | 'phone'>;
};

export type TimeSlot = {
  startsAt: string;
  endsAt: string;
  /** Free Tables with enough Seats for the requested Party */
  tablesOpen: number;
};

export type Availability = {
  restaurantId: string;
  date: string;
  timeZone: string;
  partySize: number;
  /** Most Seats at any Table of this restaurant; a bigger Party is a Large party and gets no slots */
  maxPartySize: number;
  /** True when the restaurant has no opening hours on this date */
  closed: boolean;
  slots: TimeSlot[];
};

export type AuthSession = {
  token: string;
  diner: Diner;
};

// Every HTTP response body is an envelope. Exactly one of data and error is null.
export type ApiError = {
  code: ErrorCode;
  message: string;
  details?: unknown;
};

export type ApiResponse<T> = { data: T; error: null } | { data: null; error: ApiError };
