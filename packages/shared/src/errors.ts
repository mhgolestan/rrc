// The one list of error codes an RRC API may return, with the HTTP status for each.
// Add a code here before using it. Never send a code as an inline string.
export const ERROR_CODES = {
  /** Params, query or body failed schema validation. details holds the issues. */
  VALIDATION_FAILED: 400,
  /** No token, or the token is invalid or expired */
  UNAUTHENTICATED: 401,
  /** Login with an unknown email or the wrong password */
  INVALID_CREDENTIALS: 401,
  /** Authenticated, but the resource belongs to someone else */
  FORBIDDEN: 403,
  /** No route matched */
  NOT_FOUND: 404,
  RESTAURANT_NOT_FOUND: 404,
  RESERVATION_NOT_FOUND: 404,
  /** The reservation was already canceled */
  RESERVATION_ALREADY_CANCELED: 409,
  /** The reservation has already started, so it can no longer be canceled */
  RESERVATION_ALREADY_STARTED: 422,
  /** Registration with an email that already has an account */
  EMAIL_TAKEN: 409,
  /** No free table fits the party at the requested time */
  SLOT_UNAVAILABLE: 409,
  /** The party is bigger than the Seats of every table. details.maxPartySize holds the largest. */
  PARTY_TOO_LARGE: 422,
  /** The requested time has already started */
  SLOT_IN_PAST: 422,
  /** The restaurant is closed on the requested date or at the requested time */
  RESTAURANT_CLOSED: 422,
  INTERNAL: 500,
} as const satisfies Record<string, number>;

export type ErrorCode = keyof typeof ERROR_CODES;

export function statusForError(code: ErrorCode): number {
  return ERROR_CODES[code];
}

export function isErrorCode(value: unknown): value is ErrorCode {
  return typeof value === 'string' && Object.hasOwn(ERROR_CODES, value);
}
