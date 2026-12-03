import request from 'supertest';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { makeRegistration } from '../../../../test/users.ts';
import { createApp } from '../../../create-app.ts';
import { db } from '../../../db/db.ts';
import type { User } from '../user.schemas.ts';

const app = createApp().callback();
const credentials = makeRegistration('ivan');

let registered: User;
let signedIn: request.Response;

beforeEach(async () => {
  registered = (await request(app).post('/register').send(credentials)).body.user;
  signedIn = await request(app).post('/signin').send(credentials);
});

describe('GET /me', () => {
  test('returns the signed-in user, with their private email, for the access token from /signin', async () => {
    const response = await request(app)
      .get('/me')
      .set('Authorization', `Bearer ${signedIn.body.accessToken}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      user: { ...registered, email: credentials.email, emailIsPublic: false, avatar: null },
    });
  });

  test('answers 401 INVALID_ACCESS_TOKEN once the user is deleted', async () => {
    await db.deleteFrom('user').where('id', '=', registered.id).execute();

    const response = await request(app)
      .get('/me')
      .set('Authorization', `Bearer ${signedIn.body.accessToken}`);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' });
  });

  test('answers 401 MISSING_ACCESS_TOKEN without an Authorization header', async () => {
    const response = await request(app).get('/me');

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      code: 'MISSING_ACCESS_TOKEN',
      message: 'Missing or malformed Authorization header',
    });
  });

  test('answers 401 INVALID_ACCESS_TOKEN for the refresh token from /signin sent as the access token', async () => {
    const cookie = signedIn.headers['set-cookie']![0]!;
    const refreshToken = cookie.slice('refreshToken='.length, cookie.indexOf(';'));

    const response = await request(app).get('/me').set('Authorization', `Bearer ${refreshToken}`);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' });
  });

  test('answers 401 ACCESS_TOKEN_EXPIRED for an access token older than 15 minutes', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 16 * 60_000);

    const response = await request(app)
      .get('/me')
      .set('Authorization', `Bearer ${signedIn.body.accessToken}`);
    vi.useRealTimers();

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ code: 'ACCESS_TOKEN_EXPIRED', message: 'Access token expired' });
  });
});

describe('PUT /me/email', () => {
  function updateEmail(setting: { email: string; isPublic: boolean }) {
    return request(app)
      .put('/me/email')
      .set('Authorization', `Bearer ${signedIn.body.accessToken}`)
      .send(setting);
  }

  test('stores the email as it was written and whether it is public, and GET /me shows them', async () => {
    const response = await updateEmail({ email: 'Ivan.Petrov@Example.com', isPublic: true });

    const me = await request(app).get('/me').set('Authorization', `Bearer ${signedIn.body.accessToken}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ email: 'Ivan.Petrov@Example.com', isPublic: true });
    expect(me.body.user).toMatchObject({ email: 'Ivan.Petrov@Example.com', emailIsPublic: true });
  });

  test("answers 409 EMAIL_TAKEN for another user's email written in another case, and keeps the old one", async () => {
    const maria = makeRegistration('maria');
    await request(app).post('/register').send(maria);

    const response = await updateEmail({ email: maria.email.toUpperCase(), isPublic: false });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ code: 'EMAIL_TAKEN', message: 'User with this email already exists' });
    const me = await request(app).get('/me').set('Authorization', `Bearer ${signedIn.body.accessToken}`);
    expect(me.body.user.email).toBe(credentials.email);
  });

  test("answers 401 INVALID_ACCESS_TOKEN to a deleted user's access token", async () => {
    await db.deleteFrom('user').where('id', '=', registered.id).execute();

    const response = await updateEmail({ email: 'ivan@example.org', isPublic: false });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' });
  });
});

describe('DELETE /me', () => {
  function deleteSignedInAccount(password: string) {
    return request(app)
      .delete('/me')
      .set('Authorization', `Bearer ${signedIn.body.accessToken}`)
      .send({ password });
  }

  async function expectNothingDeleted() {
    expect(await db.selectFrom('user').select(['id', 'name']).execute()).toEqual([registered]);
    expect(await db.selectFrom('refresh_token').selectAll().execute()).toHaveLength(2);
  }

  test('deletes the user and all their refresh tokens, and clears the refresh token cookie', async () => {
    const response = await deleteSignedInAccount(credentials.password);

    expect(response.status).toBe(204);
    expect(response.headers['set-cookie']).toEqual([
      'refreshToken=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; samesite=strict; httponly',
    ]);
    expect(await db.selectFrom('user').selectAll().execute()).toEqual([]);
    expect(await db.selectFrom('refresh_token').selectAll().execute()).toEqual([]);
  });

  test("answers 401 to the deleted user's access token and refresh token", async () => {
    const refreshTokenCookie = signedIn.headers['set-cookie']![0]!.split(';')[0]!;
    await deleteSignedInAccount(credentials.password);

    const me = await request(app).get('/me').set('Authorization', `Bearer ${signedIn.body.accessToken}`);
    const refreshed = await request(app).post('/refresh').set('Cookie', refreshTokenCookie);

    expect(me.status).toBe(401);
    expect(me.body).toEqual({ code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' });
    expect(refreshed.status).toBe(401);
    expect(refreshed.body).toEqual({ code: 'INVALID_REFRESH_TOKEN', message: 'Invalid refresh token' });
  });

  test('answers 403 WRONG_PASSWORD for a wrong password, and deletes nothing', async () => {
    const response = await deleteSignedInAccount('wrong-password');

    expect(response.status).toBe(403);
    expect(response.body).toEqual({ code: 'WRONG_PASSWORD', message: 'Password is incorrect' });
    await expectNothingDeleted();
  });

  test('answers 401 MISSING_ACCESS_TOKEN without an Authorization header, and deletes nothing', async () => {
    const response = await request(app).delete('/me').send({ password: credentials.password });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      code: 'MISSING_ACCESS_TOKEN',
      message: 'Missing or malformed Authorization header',
    });
    await expectNothingDeleted();
  });
});
