# Changelog

Versions apply to the whole repo. `@rrc/shared` is published to GitHub Packages with each release
so the host-stand app can use the same types.

## Unreleased

- Opening hours on the restaurant page, in the restaurant's local time

## 1.6.0 - 2026-11-10

- End-to-end suite runs both services as real processes, with simulated network latency
- Seed data adds Restaurant 6 in Paris, the first restaurant outside the US

## 1.5.0 - 2026-10-27

- Booking rejects times outside a restaurant's opening hours (`RESTAURANT_CLOSED`)
- Confirmation page shows the restaurant's time zone when it differs from the diner's

## 1.4.0 - 2026-10-13

- Passwords are hashed with scrypt and rehashed on login when the parameters change

## 1.3.0 - 2026-09-29

- Availability leaves out slots that have already started

## 1.2.0 - 2026-09-15

- Diner accounts and login

## 1.1.0 - 2026-09-08

- Booking flow and confirmation page

## 1.0.0 - 2026-09-01

- Restaurants, opening hours and availability
