# RRC

Monorepo for RRC, the Restaurant Reservation Company: the diner booking site and the two
services behind it. npm workspaces, TypeScript, Node 26.

## Layout

- `apps/web` - React 19 + Vite booking site
- `services/reservations` - Express 5 API: diner accounts, login, reservations (port 4001)
- `services/availability` - Express 5 API: restaurants, opening hours, open time slots (port 4002)
- `packages/shared` - types, request schemas, error codes, time helpers. The browser imports it too, so no Node-only code.
- `packages/db` - SQLite connection, migrations, seed data and test fixtures. Services only.
- `e2e` - end-to-end booking flows against both services

## Commands

- `npm run dev` - web and both services (needs a `.env`, copy `.env.example`)
- `npm test` - unit tests everywhere. One workspace: `npm test -w @rrc/reservations`
- `npm run test:e2e` - end-to-end suite, slow on purpose (30-60 seconds)
- `npm run lint`, `npm run typecheck`, `npm run format:check`
- `npm run db:reset` - recreate the local database with demo data

## Working in this repo

- Node runs the TypeScript directly. Use erasable syntax only: no `enum`, `namespace` or constructor parameter properties. Relative imports keep their `.ts` extension.
- Import across workspaces by package name (`@rrc/shared`), never by relative path.
- New migrations go in `packages/db/migrations` as the next numbered `.sql` file.
- After editing files, run `npx prettier --write` on the files you changed.

## API conventions

These apply to every HTTP endpoint in `services/*`.

### Response envelope

- Every JSON body is `{ "data": ..., "error": ... }`, and exactly one of them is `null`.
- Respond with `sendData(res, data, status?)` from the service's `src/http.ts`. For errors, `throw new HttpError(code, message, details?)`. Never call `res.json()` directly.
- 200 for reads and updates. 201 for creates, with a `Location` header.

### Errors

- `error` is `{ code, message, details? }`.
- `code` is a key of `ERROR_CODES` in `packages/shared/src/errors.ts`, which also sets its HTTP status. Add a new code there first; never send an inline string.
- `message` is a sentence a diner could read. `details` holds machine-readable extras such as validation issues.
- Another diner's resource is reported as not found (`RESERVATION_NOT_FOUND`), not `FORBIDDEN`.

### Routes and files

- One file per resource: `src/routes/<resource>.routes.ts`, exporting a `<resource>Router(db, ...)` factory that `src/app.ts` mounts.
- Register full paths in the router (`router.get('/reservations/:reservationId', ...)`), never a prefix in `app.use`.
- Paths are plural, lowercase and kebab-case. Params are camelCase and name their resource: `:restaurantId`, not `:id`.
- SQL lives in `src/data/<resource>.data.ts`. Route handlers don't write SQL.

### Validation

- Parse `req.params`, `req.query` and `req.body` with `parseRequest(Schema, value)`. Never read them directly.
- Schemas live in `packages/shared/src/schemas.ts`, named `<Resource>Params`, `<Action><Resource>Query` or `<Action><Resource>Body`, with a type of the same name.

### Time

- Store and send instants in UTC: ISO 8601 strings ending in `Z`, from `Date#toISOString()`.
- Calendar dates are `YYYY-MM-DD` in the restaurant's time zone (`timeZone`, an IANA name).
- Convert between UTC and restaurant-local time only with `packages/shared/src/time.ts`. Never use the server's or the browser's time zone.
- Only the web app turns UTC into local time, and only to display it.

### Every new endpoint needs

- A request schema in `packages/shared/src/schemas.ts`
- A test in `test/<resource>.routes.test.ts`, inside `describe('<METHOD> <path>')`
- An entry in `docs/api/<service>.md` under a `### <METHOD> <path>` heading

## Agent skills

### Issue tracker

Issues and specs live in GitHub Issues for `mhgolestan/rrc` (via the `gh` CLI). See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-label vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
