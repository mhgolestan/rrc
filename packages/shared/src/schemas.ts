import { z } from 'zod';

// Request schemas, one per params/query/body shape.
// Naming: <Resource>Params, <Action><Resource>Query, <Action><Resource>Body.
// Each schema has a type of the same name, so `CreateReservationBody` works as both.

const id = z.string().min(1).max(64);

/** A calendar day in the restaurant's time zone */
export const CalendarDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');

/** An instant in UTC. Offsets other than Z are rejected on purpose. */
export const UtcInstant = z.iso.datetime({ message: 'Use a UTC ISO 8601 time ending in Z' });

export const PartySize = z.coerce.number().int().min(1).max(20);

// ---- availability service ----

export const RestaurantParams = z.object({ restaurantId: id });
export type RestaurantParams = z.infer<typeof RestaurantParams>;

export const ListRestaurantsQuery = z.object({
  city: z.string().min(1).max(80).optional(),
});
export type ListRestaurantsQuery = z.infer<typeof ListRestaurantsQuery>;

export const GetAvailabilityQuery = z.object({
  date: CalendarDate,
  partySize: PartySize,
});
export type GetAvailabilityQuery = z.infer<typeof GetAvailabilityQuery>;

// ---- reservations service ----

export const ReservationParams = z.object({ reservationId: id });
export type ReservationParams = z.infer<typeof ReservationParams>;

export const ListReservationsQuery = z.object({});
export type ListReservationsQuery = z.infer<typeof ListReservationsQuery>;

export const CreateReservationBody = z.object({
  restaurantId: id,
  startsAt: UtcInstant,
  partySize: PartySize,
  // empty or missing means none
  specialRequests: z
    .string()
    .trim()
    .max(500)
    .nullish()
    .transform((v) => v || null),
});
export type CreateReservationBody = z.infer<typeof CreateReservationBody>;

export const CancelReservationBody = z.object({
  reason: z.string().trim().min(1).max(500),
});
export type CancelReservationBody = z.infer<typeof CancelReservationBody>;

export const RegisterDinerBody = z.object({
  email: z.email().max(200),
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().min(7).max(30).optional(),
  password: z.string().min(10, 'Use at least 10 characters').max(200),
});
export type RegisterDinerBody = z.infer<typeof RegisterDinerBody>;

export const UpdateDinerBody = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    // null clears the phone number
    phone: z.string().trim().min(7).max(30).nullable().optional(),
  })
  .refine((b) => b.name !== undefined || b.phone !== undefined, 'Send a name or a phone number');
export type UpdateDinerBody = z.infer<typeof UpdateDinerBody>;

export const LoginBody = z.object({
  email: z.email(),
  password: z.string().min(1),
});
export type LoginBody = z.infer<typeof LoginBody>;
