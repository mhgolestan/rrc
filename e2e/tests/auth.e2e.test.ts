import { DEMO_DINER } from '@rrc/db/seed';
import type { AuthSession, Diner } from '@rrc/shared';
import { describe, expect, it } from 'vitest';
import { call, logInAsDemo, registerDiner } from '../src/client.ts';

describe('logging in', () => {
  it('lets the demo diner log in', async () => {
    const session = await logInAsDemo();
    expect(session.diner).toMatchObject({ email: DEMO_DINER.email, name: DEMO_DINER.name });
  });

  it('rejects the wrong password', async () => {
    const result = await call<AuthSession>('reservations', '/auth/login', {
      method: 'POST',
      body: { email: DEMO_DINER.email, password: 'not-the-password' },
    });
    expect(result.status).toBe(401);
    expect(result.body.error?.code).toBe('INVALID_CREDENTIALS');
  });

  it('returns the logged-in diner from /auth/me', async () => {
    const session = await logInAsDemo();
    const result = await call<Diner>('reservations', '/auth/me', { token: session.token });
    expect(result.body.data?.id).toBe(session.diner.id);
  });

  it('needs a token for /auth/me', async () => {
    const result = await call<Diner>('reservations', '/auth/me');
    expect(result.status).toBe(401);
  });
});

describe('creating an account', () => {
  it('registers a new diner and logs them in', async () => {
    const session = await registerDiner();
    const me = await call<Diner>('reservations', '/auth/me', { token: session.token });
    expect(me.body.data?.email).toBe(session.diner.email);
  });

  it('refuses a second account with the same email', async () => {
    const result = await call<AuthSession>('reservations', '/auth/register', {
      method: 'POST',
      body: { email: DEMO_DINER.email, name: 'Copy Cat', password: 'copy-cat-password' },
    });
    expect(result.status).toBe(409);
    expect(result.body.error?.code).toBe('EMAIL_TAKEN');
  });
});
