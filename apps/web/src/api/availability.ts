import type { Availability, Restaurant, RestaurantWithHours } from '@rrc/shared';
import { apiRequest } from './client.ts';

export function listRestaurants(): Promise<Restaurant[]> {
  return apiRequest('availability', '/restaurants');
}

export function getRestaurant(restaurantId: string): Promise<RestaurantWithHours> {
  return apiRequest('availability', `/restaurants/${encodeURIComponent(restaurantId)}`);
}

export function getAvailability(
  restaurantId: string,
  date: string,
  partySize: number,
): Promise<Availability> {
  const query = new URLSearchParams({ date, partySize: String(partySize) });
  return apiRequest(
    'availability',
    `/restaurants/${encodeURIComponent(restaurantId)}/availability?${query}`,
  );
}
