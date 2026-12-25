import { migrate, openDatabase } from '@rrc/db';
import { seedIfEmpty } from '@rrc/db/seed';
import { createApp } from './app.ts';
import { loadConfig } from './config.ts';
import { createNotifier } from './notify.ts';

const config = loadConfig();
const db = openDatabase(config.databaseUrl);

const applied = migrate(db);
if (applied.length) console.info(`Applied migrations: ${applied.join(', ')}`);
const seeded = seedIfEmpty(db);
if (seeded) console.info(`Empty database, seeded ${seeded.reservations} reservations`);

const app = createApp(db, {
  sessionSecret: config.sessionSecret,
  notifier: createNotifier(config.notifyApiKey),
});

app.listen(config.port, () => {
  console.info(`reservations listening on http://localhost:${config.port}`);
});
