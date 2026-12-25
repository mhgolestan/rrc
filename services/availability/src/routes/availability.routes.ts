import type { Database } from '@rrc/db';
import { GetAvailabilityQuery, RestaurantParams } from '@rrc/shared';
import { Router } from 'express';
import { findAvailability } from '../availability.ts';
import { findRestaurant } from '../data/restaurants.data.ts';
import { HttpError, parseRequest, sendData } from '../http.ts';

export function availabilityRouter(db: Database, now: () => Date = () => new Date()): Router {
  const router = Router();

  router.get('/restaurants/:restaurantId/availability', (req, res) => {
    const { restaurantId } = parseRequest(RestaurantParams, req.params);
    const { date, partySize } = parseRequest(GetAvailabilityQuery, req.query);
    const restaurant = findRestaurant(db, restaurantId);
    if (!restaurant) {
      throw new HttpError('RESTAURANT_NOT_FOUND', `No restaurant with id ${restaurantId}.`);
    }
    sendData(res, findAvailability(db, restaurant, date, partySize, now()));
  });

  return router;
}
