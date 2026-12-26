import type { Database } from '@rrc/db';
import { LoginBody, RegisterDinerBody, UpdateDinerBody } from '@rrc/shared';
import { Router } from 'express';
import { DECOY_HASH, hashPassword, needsRehash, verifyPassword } from '../auth/passwords.ts';
import { currentDinerId, requireDiner } from '../auth/require-diner.ts';
import { issueToken } from '../auth/tokens.ts';
import {
  findDinerByEmail,
  findDinerById,
  insertDiner,
  updateDiner,
  updatePasswordHash,
} from '../data/diners.data.ts';
import { HttpError, parseRequest, sendData } from '../http.ts';

export function authRouter(
  db: Database,
  sessionSecret: string,
  now: () => Date = () => new Date(),
): Router {
  const router = Router();

  // Create an account and log in
  router.post('/auth/register', async (req, res) => {
    const body = parseRequest(RegisterDinerBody, req.body);
    if (findDinerByEmail(db, body.email)) {
      throw new HttpError('EMAIL_TAKEN', 'There is already an account with that email.');
    }
    const diner = insertDiner(db, {
      email: body.email,
      name: body.name,
      phone: body.phone ?? null,
      passwordHash: await hashPassword(body.password),
    });
    sendData(res, { token: issueToken(diner.id, sessionSecret, now()), diner }, 201);
  });

  // Log in with email and password
  router.post('/auth/login', async (req, res) => {
    const { email, password } = parseRequest(LoginBody, req.body);
    const found = findDinerByEmail(db, email);
    // Check a decoy hash for unknown emails so both cases take the same time
    const valid = await verifyPassword(password, found?.passwordHash ?? DECOY_HASH);
    if (!found || !valid) {
      throw new HttpError('INVALID_CREDENTIALS', 'That email and password do not match.');
    }
    if (needsRehash(found.passwordHash)) {
      updatePasswordHash(db, found.diner.id, await hashPassword(password));
    }
    sendData(res, { token: issueToken(found.diner.id, sessionSecret, now()), diner: found.diner });
  });

  // The logged-in diner
  router.get('/auth/me', requireDiner(sessionSecret, now), (_req, res) => {
    const diner = findDinerById(db, currentDinerId(res));
    if (!diner) throw new HttpError('UNAUTHENTICATED', 'Log in to continue.');
    sendData(res, diner);
  });

  // Change the logged-in diner's name and/or phone number
  router.patch('/auth/me', requireDiner(sessionSecret, now), (req, res) => {
    const body = parseRequest(UpdateDinerBody, req.body);
    const diner = updateDiner(db, currentDinerId(res), body);
    if (!diner) throw new HttpError('UNAUTHENTICATED', 'Log in to continue.');
    sendData(res, diner);
  });

  return router;
}
