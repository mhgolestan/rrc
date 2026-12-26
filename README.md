# RRC - the Restaurant Reservation Company

Diners pick a restaurant, a date and a party size, see the times that are actually free, and book a table.

| Workspace               | What it is                                                       |
| ----------------------- | ---------------------------------------------------------------- |
| `apps/web`              | React 19 + Vite booking site                                     |
| `services/reservations` | Express 5 API for diner accounts, login and reservations         |
| `services/availability` | Express 5 API for restaurants, opening hours and open time slots |
| `packages/shared`       | Types, request schemas, error codes and time helpers used by all |
| `packages/db`           | SQLite connection, migrations, demo data and test fixtures       |
| `e2e`                   | End-to-end booking flows against both services as real processes |

## Getting started

Requires Node 26. There's no database server to install - the services use the SQLite that ships with Node (`node:sqlite`).

```bash
nvm use
npm install
cp .env.example .env
npm run dev
```

Open <http://localhost:5173> and log in as `demo@rrc.example` / `reservations-demo`.

The first start creates `.data/rrc.db` and fills it with six restaurants and three weeks of reservations. `npm run db:reset` puts it back to that state.

## Commands

| Command                | Does                                                           |
| ---------------------- | -------------------------------------------------------------- |
| `npm run dev`          | Web app on :5173, reservations on :4001, availability on :4002 |
| `npm test`             | Unit tests in every workspace (a few seconds)                  |
| `npm run test:e2e`     | End-to-end suite (30-60 seconds, see below)                    |
| `npm run lint`         | ESLint                                                         |
| `npm run typecheck`    | `tsc --noEmit` in every workspace                              |
| `npm run format:check` | Prettier                                                       |
| `npm run db:reset`     | Recreate the local database with demo data                     |
| `npm run release`      | Bump versions and the changelog (see `scripts/release.mjs`)    |

## How it fits together

- **No build step for backend code.** Node 26 runs TypeScript directly, so services start with `node src/index.ts`. That allows only erasable syntax: no `enum`, and relative imports keep their `.ts` extension. TypeScript is only the typechecker.
- **One shared database.** Both services open the same SQLite file. The availability service owns restaurants, hours and tables; the reservations service owns diners and reservations. Booking checks for a free table and inserts the reservation in one `BEGIN IMMEDIATE` transaction, so two diners can't get the same table.
- **Times are UTC until they're on screen.** The API stores and sends UTC instants. Restaurants are in five time zones (Boston, Brooklyn, Chicago, Denver, San Francisco and Paris), so the web app shows every time in the restaurant's own zone with the helpers in `packages/shared/src/time.ts`.
- **Every response is an envelope.** `{ data, error }`, with error codes from one list in `packages/shared/src/errors.ts`. API reference: [`docs/api`](docs/api).

## Tests

Unit tests use a fresh in-memory database per test file, so they never touch `.data/rrc.db` and can run in parallel from several checkouts at once.

The end-to-end suite starts both services as separate processes against a temporary database and waits `E2E_LATENCY_MS` (750 ms by default) before every request, to behave more like a real-world connection. `E2E_LATENCY_MS=0 npm run test:e2e` runs it in a few seconds.
