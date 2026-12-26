# Reservations service API

Base URL in development: `http://localhost:4001` (the web app reaches it at `/api/reservations`).

Every response is a `{ data, error }` envelope. Error codes are listed in
`packages/shared/src/errors.ts`. Endpoints marked **Auth** need an
`Authorization: Bearer <token>` header from `POST /auth/login` or `POST /auth/register`.

## Accounts

### POST /auth/register

Create a diner account and log in.

Body (`RegisterDinerBody`):

| Field      | Type   | Notes                    |
| ---------- | ------ | ------------------------ |
| `email`    | string | Unique, case-insensitive |
| `name`     | string | 1-120 characters         |
| `phone`    | string | Optional                 |
| `password` | string | At least 10 characters   |

`201` with `{ token, diner }`.

Errors: `VALIDATION_FAILED`, `EMAIL_TAKEN`.

### POST /auth/login

Log in with email and password. Body (`LoginBody`): `email`, `password`.

`200` with `{ token, diner }`. Tokens last 72 hours.

Errors: `VALIDATION_FAILED`, `INVALID_CREDENTIALS` (also returned for an unknown email).

### GET /auth/me

**Auth.** The logged-in diner.

`200` with a `Diner`. Errors: `UNAUTHENTICATED`.

### PATCH /auth/me

**Auth.** Change the logged-in diner's name and/or phone number.

Body (`UpdateDinerBody`), send at least one:

| Field   | Type          | Notes                             |
| ------- | ------------- | --------------------------------- |
| `name`  | string        | 1-120 characters                  |
| `phone` | string / null | 7-30 characters; `null` clears it |

`200` with the updated `Diner`. Errors: `VALIDATION_FAILED`, `UNAUTHENTICATED`.

## Reservations

### POST /reservations

**Auth.** Book a table. The service picks the first table that's free for the whole seating.

Body (`CreateReservationBody`):

| Field             | Type   | Notes                                                                    |
| ----------------- | ------ | ------------------------------------------------------------------------ |
| `restaurantId`    | string |                                                                          |
| `startsAt`        | string | UTC, ending in `Z`. Use a slot from availability.                        |
| `partySize`       | number | 1-20                                                                     |
| `specialRequests` | string | Optional note, trimmed, up to 500 characters. Empty is stored as `null`. |

The booking gets the smallest free table whose seats are at least `partySize` (ties by table id). If none is free, `SLOT_UNAVAILABLE`.

`201` with a `ReservationDetail` and a `Location: /reservations/<id>` header.

```json
{
  "data": {
    "id": "rsv_7KQ2M9XAD1",
    "restaurantId": "restaurant-6",
    "tableId": "restaurant-6-t3",
    "dinerId": "din_DEMO000001",
    "partySize": 2,
    "startsAt": "2026-12-04T18:00:00.000Z",
    "endsAt": "2026-12-04T19:30:00.000Z",
    "status": "confirmed",
    "specialRequests": "High chair please",
    "createdAt": "2026-11-18T15:00:00.000Z",
    "tableLabel": "T3",
    "restaurant": {
      "id": "restaurant-6",
      "name": "Restaurant 6",
      "neighborhood": "Le Marais",
      "city": "Paris",
      "timeZone": "Europe/Paris",
      "phone": "+33 1 99 00 41 77"
    }
  },
  "error": null
}
```

Errors: `VALIDATION_FAILED`, `UNAUTHENTICATED`, `RESTAURANT_NOT_FOUND`, `PARTY_TOO_LARGE`, `SLOT_IN_PAST`,
`RESTAURANT_CLOSED`, `SLOT_UNAVAILABLE`.

`PARTY_TOO_LARGE` (422) means the party is bigger than the seats of every table at the restaurant.
`details.maxPartySize` is the largest party it can seat. It is checked right after the restaurant
is found, before the time checks, because another time can't fix it. A restaurant with no tables
seats nobody: every booking there gets `PARTY_TOO_LARGE` with `maxPartySize` 0. `SLOT_UNAVAILABLE` still means
a table fits but is taken.

### GET /reservations

**Auth.** The logged-in diner's upcoming reservations: `confirmed` and starting at or after the
current time, soonest first. `200` with an array of `ReservationDetail` (empty if none). Each
includes `specialRequests` (`string` or `null`).

Errors: `UNAUTHENTICATED`.

### GET /reservations/:reservationId

**Auth.** One of the logged-in diner's reservations, as a `ReservationDetail`, including `specialRequests` (`string` or `null`).

Errors: `VALIDATION_FAILED`, `UNAUTHENTICATED`, `RESERVATION_NOT_FOUND` (also returned for a
reservation that belongs to another diner).

### POST /reservations/:reservationId/cancellation

**Auth.** Cancels one of the logged-in diner's reservations and records why. Body:
`{ "reason": string }`, trimmed, 1-500 characters. `200` with the updated `ReservationDetail`:
`status` is `cancelled`, `canceledAt` is the UTC time of cancellation and `cancellationReason` the
reason. The table is freed for new bookings and availability, and the reservation no longer appears
in `GET /reservations`.

Errors: `VALIDATION_FAILED`, `UNAUTHENTICATED`, `RESERVATION_NOT_FOUND` (also for another diner's
reservation), `RESERVATION_ALREADY_CANCELED` (409), `RESERVATION_ALREADY_STARTED` (422, the
reservation has started or is completed / a no-show).
