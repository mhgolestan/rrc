import { migrate, openDatabase } from '@rrc/db';
import { seedIfEmpty } from '@rrc/db/seed';
import { createApp } from './app.ts';
import { loadConfig } from './config.ts';

const config = loadConfig();
const db = openDatabase(config.databaseUrl);

const applied = migrate(db);
if (applied.length) console.info(`Applied migrations: ${applied.join(', ')}`);
const seeded = seedIfEmpty(db);
if (seeded) console.info(`Empty database, seeded ${seeded.restaurants} restaurants`);

createApp(db).listen(config.port, () => {
  console.info(`availability listening on http://localhost:${config.port}`);
});
