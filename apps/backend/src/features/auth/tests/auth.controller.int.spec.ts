import { verifyToken } from '@library-community/service-lib';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { describe, expect, test } from 'vitest';
import { makeRegistration, uniqueEmail } from '../../../../test/users.ts';
import { CONFIG } from '../../../config.ts';
import { createApp } from '../../../create-app.ts';
import { db } from '../../../db/db.ts';

const app = createApp().callback();
const data = makeRegistration('ivan');

async function expectSignedIn(response: request.Response, userId: number) {
  expect(verifyToken(response.body.accessToken, 'access', CONFIG.JWT_PUBLIC_KEY)._unsafeUnwrap().sub).toBe(
    String(userId)
  );
  const cookie = response.headers['set-cookie']![0]!;
  expect(cookie).toMatch(/^refreshToken=[^;]+;.*httponly/);
  const refreshToken = cookie.slice('refreshToken='.length, cookie.indexOf(';'));
  const { jti } = verifyToken(refreshToken, 'refresh', CONFIG.JWT_PUBLIC_KEY)._unsafeUnwrap();
  const stored = await db.selectFrom('refresh_token').selectAll().where('id', '=', jti!).execute();
  expect(stored).toEqual([{ id: jti, userId, expiresAt: expect.any(Date) }]);
}

describe('POST /register', () => {
  test('saves the new user with its password hashed', async () => {
    const response = await request(app).post('/register').send(data);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      user: { id: expect.any(Number), name: data.name },
      accessToken: expect.any(String),
    });

    const saved = await db
      .selectFrom('user')
      .selectAll()
      .where('id', '=', response.body.user.id)
      .executeTakeFirstOrThrow();
    expect(saved.password).not.toBe(data.password);
    expect(await bcrypt.compare(data.password, saved.password)).toBe(true);
  });

  test('signs the new user in: returns an access token and stores the refresh token in an httpOnly cookie', async () => {
    const response = await request(app).post('/register').send(data);

    await expectSignedIn(response, response.body.user.id);
  });

  test.each([
    ['Cyrillic', 'Иван'],
    ['Chinese', '王小明'],
  ])('saves a name written in %s unchanged', async (_, name) => {
    const response = await request(app).post('/register').send({ ...data, name });

    expect(response.status).toBe(201);
    expect(response.body.user.name).toBe(name);
    const saved = await db
      .selectFrom('user')
      .select('name')
      .where('id', '=', response.body.user.id)
      .executeTakeFirstOrThrow();
    expect(saved.name).toBe(name);
  });

  test('answers 409 USER_TAKEN for a taken name', async () => {
    await request(app).post('/register').send(data);

    const response = await request(app).post('/register').send({ ...data, email: uniqueEmail() });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      code: 'USER_TAKEN',
      message: 'User with this name or email already exists',
    });
  });

  test('answers 409 USER_TAKEN for a taken email written in another case', async () => {
    await request(app).post('/register').send(data);

    const response = await request(app)
      .post('/register')
      .send({ ...data, name: 'maria', email: data.email.toUpperCase() });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      code: 'USER_TAKEN',
      message: 'User with this name or email already exists',
    });
  });

  test('answers 409 USER_TAKEN when both the name and the email are taken', async () => {
    await request(app).post('/register').send(data);

    const response = await request(app).post('/register').send(data);

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('USER_TAKEN');
  });
});

describe('POST /signin', () => {
  test('returns an access token and stores the refresh token in an httpOnly cookie', async () => {
    const registered = await request(app).post('/register').send(data);

    const response = await request(app).post('/signin').send(data);

    expect(response.status).toBe(200);
    await expectSignedIn(response, registered.body.user.id);
  });

  test.each([
    ['a wrong password', { name: 'ivan', password: 'wrong-password' }],
    ['an unknown name', { name: 'nobody', password: 'secret-1' }],
  ])('answers the same 401 for %s', async (_, credentials) => {
    await request(app).post('/register').send(data);

    const response = await request(app).post('/signin').send(credentials);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      code: 'WRONG_CREDENTIALS',
      message: 'Username or password is incorrect',
    });
  });
});

describe('POST /refresh and POST /signout', () => {
  test('refresh gives new access tokens until signout revokes the refresh token', async () => {
    const browser = request.agent(app);
    const registered = await browser.post('/register').send(data);

    const refreshed = await browser.post('/refresh');
    expect(refreshed.status).toBe(200);
    expect(verifyToken(refreshed.body.accessToken, 'access', CONFIG.JWT_PUBLIC_KEY)._unsafeUnwrap().sub).toBe(
      String(registered.body.user.id)
    );

    const signedOut = await browser.post('/signout');
    expect(signedOut.status).toBe(204);
    expect(await db.selectFrom('refresh_token').selectAll().execute()).toEqual([]);

    const afterSignout = await browser.post('/refresh');
    expect(afterSignout.status).toBe(401);
    expect(afterSignout.body).toEqual({
      code: 'MISSING_REFRESH_TOKEN',
      message: 'Missing refresh token',
    });
  });

  test('a revoked refresh token stops working even if the client kept it', async () => {
    await request(app).post('/register').send(data);
    const signedIn = await request(app).post('/signin').send(data);
    const cookie = signedIn.headers['set-cookie']![0]!.split(';')[0]!;

    await request(app).post('/signout').set('Cookie', cookie);
    const response = await request(app).post('/refresh').set('Cookie', cookie);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      code: 'INVALID_REFRESH_TOKEN',
      message: 'Invalid refresh token',
    });
  });
});
