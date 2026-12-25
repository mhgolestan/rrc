import { DEMO_DINER } from '@rrc/db/seed';
import {
  addDays,
  restaurantToday,
  weekdayOf,
  type ApiResponse,
  type Availability,
  type AuthSession,
  type RestaurantWithHours,
  type TimeSlot,
} from '@rrc/shared';
import { inject } from 'vitest';

// Every request waits E2E_LATENCY_MS first (default 750ms) to behave like a diner on
// a phone network. Timing bugs between the two services show up under latency that
// localhost would hide. Set E2E_LATENCY_MS=0 for a fast local run.
const LATENCY_MS = Number(process.env.E2E_LATENCY_MS ?? 750);

type Service = 'reservations' | 'availability';

export type Result<T> = { status: number; body: ApiResponse<T> };

export async function call<T>(
  service: Service,
  path: string,
  options: { method?: string; body?: unknown; token?: string } = {},
): Promise<Result<T>> {
  await new Promise((resolve) => setTimeout(resolve, LATENCY_MS));
  const base = inject(service === 'reservations' ? 'reservationsUrl' : 'availabilityUrl');
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  const response = await fetch(`${base}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  return { status: response.status, body: (await response.json()) as ApiResponse<T> };
}

/** The data from a successful call, or a thrown error with the API's message. */
export function dataOf<T>(result: Result<T>): T {
  if (result.body.error) {
    throw new Error(`${result.status} ${result.body.error.code}: ${result.body.error.message}`);
  }
  return result.body.data;
}

export async function logInAsDemo(): Promise<AuthSession> {
  return dataOf(
    await call<AuthSession>('reservations', '/auth/login', {
      method: 'POST',
      body: { email: DEMO_DINER.email, password: DEMO_DINER.password },
    }),
  );
}

let dinerCount = 0;

export async function registerDiner(): Promise<AuthSession> {
  dinerCount++;
  return dataOf(
    await call<AuthSession>('reservations', '/auth/register', {
      method: 'POST',
      body: {
        email: `e2e-${Date.now()}-${dinerCount}@example.com`,
        name: `E2E Diner ${dinerCount}`,
        password: 'e2e-password-123',
      },
    }),
  );
}

export async function getRestaurant(id: string): Promise<RestaurantWithHours> {
  return dataOf(await call<RestaurantWithHours>('availability', `/restaurants/${id}`));
}

/** The first date at least `daysAhead` days out when the restaurant is open. */
export function nextOpenDate(restaurant: RestaurantWithHours, daysAhead = 7): string {
  let date = addDays(restaurantToday(restaurant.timeZone), daysAhead);
  while (!restaurant.hours.some((hours) => hours.weekday === weekdayOf(date))) {
    date = addDays(date, 1);
  }
  return date;
}

export async function openSlots(
  restaurantId: string,
  date: string,
  partySize = 2,
): Promise<TimeSlot[]> {
  const availability = dataOf(
    await call<Availability>(
      'availability',
      `/restaurants/${restaurantId}/availability?date=${date}&partySize=${partySize}`,
    ),
  );
  return availability.slots;
}
