import { rmSync } from 'node:fs';
import { databasePath, loadRootEnv, migrate, openDatabase, requireEnv } from './index.ts';
import { DEMO_DINER, seed } from './seed.ts';

// npm run db:migrate | db:seed | db:reset (from the repo root)

const command = process.argv[2];
loadRootEnv();
const url = requireEnv('DATABASE_URL');

if (command === 'reset') {
  const file = databasePath(url);
  if (file !== ':memory:') {
    for (const suffix of ['', '-wal', '-shm']) rmSync(file + suffix, { force: true });
  }
}

const db = openDatabase(url);
const applied = migrate(db);
console.info(
  applied.length
    ? `Applied ${applied.length} migration(s): ${applied.join(', ')}`
    : 'Schema up to date',
);

if (command === 'seed' || command === 'reset') {
  const summary = seed(db);
  console.info(
    `Seeded ${summary.restaurants} restaurants, ${summary.tables} tables, ${summary.diners} diners, ${summary.reservations} reservations`,
  );
  console.info(`Log in as ${DEMO_DINER.email} / ${DEMO_DINER.password}`);
} else if (command !== 'migrate') {
  console.error('Usage: node packages/db/src/cli.ts <migrate|seed|reset>');
  process.exitCode = 1;
}

db.close();
