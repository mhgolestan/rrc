import { randomBytes } from 'node:crypto';

// Crockford base32: no I, L, O or U, so ids read cleanly over the phone.
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** A short random id with a type prefix, e.g. rsv_7KQ2M9XAD1 */
export function newId(prefix: 'rsv' | 'din'): string {
  const bytes = randomBytes(10);
  let id = '';
  for (const byte of bytes) id += ALPHABET[byte % 32];
  return `${prefix}_${id}`;
}
