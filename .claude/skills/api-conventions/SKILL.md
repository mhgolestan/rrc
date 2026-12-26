---
name: api-conventions
description: 'Conventions for RRC HTTP endpoints: response envelope, error codes, route files, time handling. USE FOR: add an endpoint, add or change an API route, return an error from a route, add a request schema. DO NOT USE FOR: web UI, CSS, database migrations.'
user-invocable: false
paths:
---

### Every new or changed endpoint needs

- A request schema in `packages/shared/src/schemas.ts`
- A test in `test/<resource>.routes.test.ts`, inside `describe('<METHOD> <path>')`
- An entry in `docs/api/<service-folder-name>.md`, where `<service-folder-name>` is the name of the directory under `services/` that contains the route, under a `### <METHOD> <path>` heading

Changing one means updating all three. Then run `node .claude/skills/api-conventions/scripts/check-endpoint.mjs <METHOD> <path>`; fix each FAIL.

### Response envelope

- Every JSON response body is `{ "data": ..., "error": null }` or `{ "data": null, "error": ... }`; exactly one is null.
- Use `sendData(res, data, status?)` for success responses and throw `HttpError(code, message, details?)` for errors. Use 200 for reads and updates, and 201 plus a `Location` header for creates.

### Error codes

- `error` has the shape `{ "code": ..., "message": ..., "details"?: ... }`: `message` is diner-readable, `details` machine-readable.
- Use a key from `ERROR_CODES` in `packages/shared/src/errors.ts`; add a new code there before using it. Report another diner's resource as `RESERVATION_NOT_FOUND`, not `FORBIDDEN`.

### Time handling

- Store and send instants as UTC ISO 8601 strings ending in `Z`, produced with `Date#toISOString()`.
- Represent restaurant-local calendar dates as `YYYY-MM-DD` in the restaurant's IANA `timeZone`.
- Convert between UTC and restaurant-local time only with `packages/shared/src/time.ts`; do not use the server or browser time zone. Only the web app converts UTC to local time for display.
