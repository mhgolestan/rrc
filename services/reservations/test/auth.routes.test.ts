import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { hashPassword } from '../src/auth/passwords.ts';
import { setup, type TestContext } from './helpers.ts';

let ctx: TestContext;

beforeEach(() => {
  ctx = setup();
});

describe('POST /auth/register', () => {
  it('creates a diner and returns a token', async () => {
    const res = await request(ctx.app).post('/auth/register').send({
      email: 'alex@example.com',
      name: 'Alex Chen',
      password: 'correct horse battery',
    });
    expect(res.status).toBe(201);
    expect(res.body.data.token).toMatch(/^[\w-]+\.[\w-]+$/);
    expect(res.body.data.diner).toMatchObject({ email: 'alex@example.com', name: 'Alex Chen' });
    expect(res.body.data.diner).not.toHaveProperty('passwordHash');
  });

  it('stores an scrypt hash, not the password', async () => {
    await request(ctx.app).post('/auth/register').send({
      email: 'alex@example.com',
      name: 'Alex Chen',
      password: 'correct horse battery',
    });
    const row = ctx.db
      .prepare('SELECT password_hash FROM diners WHERE email = ?')
      .get('alex@example.com');
    expect(String(row?.password_hash)).toMatch(/^scrypt\$16384\$8\$1\$/);
  });

  it('returns EMAIL_TAKEN for an existing email', async () => {
    const res = await request(ctx.app).post('/auth/register').send({
      email: 'SAM@example.com',
      name: 'Sam Again',
      password: 'correct horse battery',
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });
});

describe('POST /auth/login', () => {
  beforeEach(async () => {
    ctx.db
      .prepare('UPDATE diners SET password_hash = ? WHERE id = ?')
      .run(await hashPassword('correct horse battery'), ctx.diner.id);
  });

  it('returns a token for the right password', async () => {
    const res = await request(ctx.app)
      .post('/auth/login')
      .send({ email: 'sam@example.com', password: 'correct horse battery' });
    expect(res.status).toBe(200);
    expect(res.body.data.diner.id).toBe(ctx.diner.id);
  });

  it('returns INVALID_CREDENTIALS for the wrong password', async () => {
    const res = await request(ctx.app)
      .post('/auth/login')
      .send({ email: 'sam@example.com', password: 'wrong horse battery' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('gives an unknown email the same answer', async () => {
    const res = await request(ctx.app)
      .post('/auth/login')
      .send({ email: 'nobody@example.com', password: 'correct horse battery' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });
});

describe('PATCH /auth/me', () => {
  const patch = (body: object, token = ctx.token) =>
    request(ctx.app).patch('/auth/me').set('Authorization', `Bearer ${token}`).send(body);

  it('changes the name and phone number', async () => {
    const res = await patch({ name: ' Sam R. ', phone: '555 010 2000' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      id: ctx.diner.id,
      name: 'Sam R.',
      phone: '555 010 2000',
    });
    expect(res.body.data).not.toHaveProperty('passwordHash');
    const me = await request(ctx.app).get('/auth/me').set('Authorization', `Bearer ${ctx.token}`);
    expect(me.body.data.name).toBe('Sam R.');
  });

  it('leaves a field alone when it is not sent, and clears the phone with null', async () => {
    await patch({ phone: '555 010 2000' });
    expect((await patch({ name: 'Sam Again' })).body.data.phone).toBe('555 010 2000');
    expect((await patch({ phone: null })).body.data).toMatchObject({
      name: 'Sam Again',
      phone: null,
    });
  });

  it('returns VALIDATION_FAILED for an empty body or a blank name', async () => {
    for (const body of [{}, { name: '  ' }]) {
      const res = await patch(body);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
    }
  });

  it('requires login', async () => {
    const res = await request(ctx.app).patch('/auth/me').send({ name: 'X' });
    expect(res.status).toBe(401);
  });
});

describe('GET /auth/me', () => {
  it('returns the logged-in diner', async () => {
    const res = await request(ctx.app).get('/auth/me').set('Authorization', `Bearer ${ctx.token}`);
    expect(res.body.data).toMatchObject({ id: ctx.diner.id, name: 'Sam Rivera' });
  });

  it('rejects a tampered token', async () => {
    const res = await request(ctx.app)
      .get('/auth/me')
      .set('Authorization', `Bearer ${ctx.token.slice(0, -2)}xx`);
    expect(res.status).toBe(401);
  });
});
