import type { Database } from '@rrc/db';
import express, { type Express } from 'express';
import { errorHandler, notFound, sendData } from './http.ts';
import type { Notifier } from './notify.ts';
import { authRouter } from './routes/auth.routes.ts';
import { reservationsRouter } from './routes/reservations.routes.ts';

export type AppOptions = {
  sessionSecret: string;
  notifier: Notifier;
  /** Override the clock in tests */
  now?: () => Date;
};

export function createApp(db: Database, options: AppOptions): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '50kb' }));

  const now = options.now ?? (() => new Date());

  app.get('/health', (_req, res) => sendData(res, { ok: true, service: 'reservations' }));
  app.use(authRouter(db, options.sessionSecret, now));
  app.use(reservationsRouter(db, { ...options, now }));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
