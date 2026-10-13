import request from 'supertest';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { createApp } from '../../../create-app.ts';
import { db } from '../../../db/db.ts';
import type { User } from '../user.schemas.ts';

const app = createApp().callback();
const credentials = { name: 'ivan', password: 'secret-1' };

let registered: User;
let signedIn: request.Response;

beforeEach(async () => {
  registered = (await request(app).post('/register').send(credentials)).body.user;
  signedIn = await request(app).post('/signin').send(credentials);
});

describe('GET /me', () => {
  test('returns the signed-in user for the access token from /signin', async () => {
    const response = await request(app)
      .get('/me')
      .set('Authorization', `Bearer ${signedIn.body.accessToken}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ user: registered });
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
