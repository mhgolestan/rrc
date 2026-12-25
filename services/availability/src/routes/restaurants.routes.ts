import type { Database } from '@rrc/db';
import { ListRestaurantsQuery, RestaurantParams } from '@rrc/shared';
import { Router } from 'express';
import { findRestaurant, listRestaurants } from '../data/restaurants.data.ts';
import { HttpError, parseRequest, sendData } from '../http.ts';

export function restaurantsRouter(db: Database): Router {
  const router = Router();

  router.get('/restaurants', (req, res) => {
    const query = parseRequest(ListRestaurantsQuery, req.query);
    sendData(res, listRestaurants(db, query));
  });

  router.get('/restaurants/:restaurantId', (req, res) => {
    const { restaurantId } = parseRequest(RestaurantParams, req.params);
    const restaurant = findRestaurant(db, restaurantId);
    if (!restaurant) {
      throw new HttpError('RESTAURANT_NOT_FOUND', `No restaurant with id ${restaurantId}.`);
    }
    sendData(res, restaurant);
  });

  return router;
}
