# Availability service API

Base URL in development: `http://localhost:4002` (the web app reaches it at `/api/availability`).

Every response is a `{ data, error }` envelope. Error codes are listed in
`packages/shared/src/errors.ts`. Nothing here needs a login.

## Restaurants

### GET /restaurants

Every restaurant, sorted by name.

Query (`ListRestaurantsQuery`): `city` (optional, case-insensitive).

`200` with `Restaurant[]`. Errors: `VALIDATION_FAILED`.

### GET /restaurants/:restaurantId

One restaurant with its weekly opening hours (`RestaurantWithHours`). `opens` and `closes`
are local wall-clock times in the restaurant's `timeZone`. A weekday with no entry is a closed day.

Errors: `VALIDATION_FAILED`, `RESTAURANT_NOT_FOUND`.

## Availability

### GET /restaurants/:restaurantId/availability

The seatings on one date that still have an open table big enough for the party.

Query (`GetAvailabilityQuery`):

| Field       | Type   | Notes                                     |
| ----------- | ------ | ----------------------------------------- |
| `date`      | string | `YYYY-MM-DD` in the restaurant's timezone |
| `partySize` | number | 1-20                                      |

`200` with an `Availability`. Slot times are UTC; show them with `formatInRestaurantTime`.

```json
{
  "data": {
    "restaurantId": "restaurant-6",
    "date": "2026-12-04",
    "timeZone": "Europe/Paris",
    "partySize": 2,
    "maxPartySize": 6,
    "closed": false,
    "slots": [
      {
        "startsAt": "2026-12-04T18:00:00.000Z",
        "endsAt": "2026-12-04T19:30:00.000Z",
        "tablesOpen": 4
      }
    ]
  },
  "error": null
}
```

`closed` is `true` (with no slots) when the restaurant has no hours that day. Slots that have
already started, or have no open table that fits the party, are left out.

`tablesOpen` counts only free tables whose seats are at least `partySize`. `maxPartySize` is the
most seats at any table of the restaurant. A party larger than `maxPartySize` (a large party) is
not an error: the response is `200` with `closed: false` and an empty `slots` list, unless the
restaurant is closed that day, in which case `closed` is `true` (the closed check comes first). A
restaurant with no tables has `maxPartySize` 0 and never has slots.

Errors: `VALIDATION_FAILED`, `RESTAURANT_NOT_FOUND`.
