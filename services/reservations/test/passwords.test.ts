import { describe, expect, it } from 'vitest';
import { hashPassword, needsRehash, verifyPassword } from '../src/auth/passwords.ts';
import { issueToken, verifyToken } from '../src/auth/tokens.ts';

describe('passwords', () => {
  it('verifies the password it hashed', async () => {
    const hash = await hashPassword('correct horse battery');
    expect(await verifyPassword('correct horse battery', hash)).toBe(true);
    expect(await verifyPassword('Correct horse battery', hash)).toBe(false);
  });

  it('salts every hash', async () => {
    expect(await hashPassword('same password')).not.toBe(await hashPassword('same password'));
  });

  it('refuses hashes in other formats', async () => {
    expect(await verifyPassword('anything', 'seeded-no-login')).toBe(false);
  });

  it('flags hashes made with older parameters', () => {
    expect(needsRehash('scrypt$8192$8$1$c2FsdA==$a2V5')).toBe(true);
    expect(needsRehash('scrypt$16384$8$1$c2FsdA==$a2V5')).toBe(false);
  });
});

describe('tokens', () => {
  const now = new Date('2026-12-01T18:00:00.000Z');

  it('round-trips a diner id', () => {
    expect(verifyToken(issueToken('din_1', 'secret', now), 'secret', now)).toBe('din_1');
  });

  it('rejects a token signed with another secret', () => {
    expect(verifyToken(issueToken('din_1', 'secret', now), 'other', now)).toBeNull();
  });

  it('expires after 72 hours', () => {
    const token = issueToken('din_1', 'secret', now);
    const later = new Date(now.getTime() + 73 * 3600 * 1000);
    expect(verifyToken(token, 'secret', later)).toBeNull();
  });
});
