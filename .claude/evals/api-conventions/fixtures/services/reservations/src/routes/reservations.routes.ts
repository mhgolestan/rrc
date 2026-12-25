import type { Database } from '@rrc/db';
import { CreateReservationBody, ReservationParams } from '@rrc/shared';
import { Router } from 'express';
import { currentDinerId, requireDiner } from '../auth/require-diner.ts';
import { bookTable } from '../booking.ts';
import { findDinerById } from '../data/diners.data.ts';
import { findReservationDetail } from '../data/reservations.data.ts';
import { HttpError, parseRequest, sendData } from '../http.ts';
import type { Notifier } from '../notify.ts';

type Options = {
  sessionSecret: string;
  notifier: Notifier;
  now: () => Date;
};

export function reservationsRouter(db: Database, options: Options): Router {
  const router = Router();
  const auth = requireDiner(options.sessionSecret);

  // Book a table. The service picks the table.
  router.post('/reservations', auth, (req, res) => {
    const body = parseRequest(CreateReservationBody, req.body);
    const dinerId = currentDinerId(res);
    const reservation = bookTable(db, { ...body, dinerId }, options.now());
    const detail = findReservationDetail(db, reservation.id)!;
    const diner = findDinerById(db, dinerId);
    if (diner) options.notifier.reservationConfirmed(detail, diner);
    res.location(`/reservations/${reservation.id}`);
    sendData(res, detail, 201);
  });

  // One of the logged-in diner's reservations
  router.get('/reservations/:reservationId', auth, (req, res) => {
    const { reservationId } = parseRequest(ReservationParams, req.params);
    const detail = findReservationDetail(db, reservationId);
    // Someone else's reservation looks the same as a missing one
    if (!detail || detail.dinerId !== currentDinerId(res)) {
      throw new HttpError('RESERVATION_NOT_FOUND', `No reservation with id ${reservationId}.`);
    }
    sendData(res, detail);
  });

  return router;
}
