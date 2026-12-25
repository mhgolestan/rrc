import type { Database } from '@rrc/db';
import express, { type Express } from 'express';
import { errorHandler, notFound, sendData } from './http.ts';
import { availabilityRouter } from './routes/availability.routes.ts';
import { restaurantsRouter } from './routes/restaurants.routes.ts';

export type AppOptions = {
  /** Override the clock in tests */
  now?: () => Date;
};

export function createApp(db: Database, options: AppOptions = {}): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '50kb' }));

  app.get('/health', (_req, res) => sendData(res, { ok: true, service: 'availability' }));
  app.use(restaurantsRouter(db));
  app.use(availabilityRouter(db, options.now));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
