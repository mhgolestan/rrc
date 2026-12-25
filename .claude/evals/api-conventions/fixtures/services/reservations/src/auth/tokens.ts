import { createHmac, timingSafeEqual } from 'node:crypto';

// Login tokens are stateless: base64url(JSON payload) + "." + base64url(HMAC-SHA256).
// The web app keeps the token in localStorage and sends it as a Bearer token.

const TOKEN_HOURS = 72;

type TokenPayload = { sub: string; exp: number };

function sign(data: string, secret: string): string {
  return createHmac('sha256', secret).update(data).digest('base64url');
}

export function issueToken(dinerId: string, secret: string, now = new Date()): string {
  const payload: TokenPayload = {
    sub: dinerId,
    exp: Math.floor(now.getTime() / 1000) + TOKEN_HOURS * 3600,
  };
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${data}.${sign(data, secret)}`;
}

/** The diner id in a valid, unexpired token, or null. */
export function verifyToken(token: string, secret: string, now = new Date()): string | null {
  const [data, signature] = token.split('.');
  if (!data || !signature) return null;
  const expected = Buffer.from(sign(data, secret));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  try {
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString()) as TokenPayload;
    return payload.exp > now.getTime() / 1000 ? payload.sub : null;
  } catch {
    return null;
  }
}
