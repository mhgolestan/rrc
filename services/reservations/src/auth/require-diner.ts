import type { RequestHandler, Response } from 'express';
import { sendError } from '../http.ts';
import { verifyToken } from './tokens.ts';

/** Reject requests without a valid Bearer token. Sets res.locals.dinerId. */
export function requireDiner(secret: string, now: () => Date = () => new Date()): RequestHandler {
  return (req, res, next) => {
    const header = req.get('authorization') ?? '';
    const token = header.startsWith('Bearer ') ? header.slice('Bearer '.length) : '';
    const dinerId = token ? verifyToken(token, secret, now()) : null;
    if (!dinerId) {
      sendError(res, 'UNAUTHENTICATED', 'Log in to continue.');
      return;
    }
    res.locals.dinerId = dinerId;
    next();
  };
}

/** The logged-in diner's id. Only call this after requireDiner. */
export function currentDinerId(res: Response): string {
  return res.locals.dinerId as string;
}
