import { logger } from '@library-community/service-lib';
import type Koa from 'koa';
import { err, ok } from 'neverthrow';
import request from 'supertest';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import { CONFIG } from '../../../config.ts';
import { createApp } from '../../../create-app.ts';
import { createAccessToken } from '../../auth/tokens.ts';
import type { EmailTaken, UserNotFound, WrongPassword } from '../user.errors.ts';
import type { UserService } from '../user.service.ts';

let userService: Mocked<UserService>;
let app: ReturnType<Koa['callback']>;

beforeEach(() => {
  userService = {
    getUserWithPasswordHashBy: vi.fn(),
    getUserBy: vi.fn(),
    getAccountBy: vi.fn(),
    createUser: vi.fn(),
    updateEmail: vi.fn(),
    deleteAccount: vi.fn(),
  };
  app = createApp({ userService }).callback();
});

const accessToken = createAccessToken(7, CONFIG.JWT_PRIVATE_KEY);

describe('GET /me', () => {
  const account = {
    id: 7,
    name: 'ivan',
    email: 'Ivan.Petrov@Example.com',
    emailIsPublic: false,
    avatar: { id: '0b7e2f4e-6f6c-4a5e-9d55-3c1f2a8b9e01', width: 800, height: 800 },
  };

  test('returns 200 with the user the access token was issued to, with their email', async () => {
    userService.getAccountBy.mockImplementation(async () => ok(account));

    const response = await request(app).get('/me').set('Authorization', `Bearer ${accessToken}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ user: account });
    expect(userService.getAccountBy).toHaveBeenCalledExactlyOnceWith(7);
  });

  test('answers 401 INVALID_ACCESS_TOKEN for a valid access token whose user no longer exists', async () => {
    userService.getAccountBy.mockImplementation(async () => err({ type: 'USER_NOT_FOUND' }));

    const response = await request(app).get('/me').set('Authorization', `Bearer ${accessToken}`);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' });
  });

  test('answers 401 MISSING_ACCESS_TOKEN without an Authorization header, without getting the user', async () => {
    const response = await request(app).get('/me');

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      code: 'MISSING_ACCESS_TOKEN',
      message: 'Missing or malformed Authorization header',
    });
    expect(userService.getAccountBy).not.toHaveBeenCalled();
  });

  test('answers an unexpected error with a generic 500', async () => {
    vi.spyOn(logger, 'error').mockImplementation(() => logger);
    userService.getAccountBy.mockImplementation(async () => {
      throw new Error('connection lost');
    });

    const response = await request(app).get('/me').set('Authorization', `Bearer ${accessToken}`);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  });
});

describe('PUT /me/email', () => {
  const setting = { email: 'Ivan.Petrov@Example.com', isPublic: true };

  function putEmail(body: object) {
    return request(app).put('/me/email').set('Authorization', `Bearer ${accessToken}`).send(body);
  }

  beforeEach(() => {
    userService.updateEmail.mockImplementation(async (_, updated) => ok(updated));
  });

  test('returns 200 with the email and whether it is public, as stored', async () => {
    const response = await putEmail(setting);

    expect(response.status).toBe(200);
    expect(response.body).toEqual(setting);
    expect(userService.updateEmail).toHaveBeenCalledExactlyOnceWith(7, setting);
  });

  test("drops the body fields the schema doesn't define", async () => {
    await putEmail({ ...setting, emailIsPublic: false });

    expect(userService.updateEmail).toHaveBeenCalledExactlyOnceWith(7, setting);
  });

  test.each([
    ['no email', { isPublic: true }],
    ['an email that is not an address', { ...setting, email: 'ivan.petrov' }],
    ['an email over 254 characters', { ...setting, email: `ivan@${'a'.repeat(246)}.com` }],
    ['no isPublic', { email: setting.email }],
    ['an isPublic that is not a boolean', { ...setting, isPublic: 'true' }],
  ])('answers 400 INVALID_BODY for %s, without changing the email', async (_, invalidBody) => {
    const response = await putEmail(invalidBody);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      code: 'INVALID_BODY',
      message: 'Invalid body',
      issues: [expect.objectContaining({ path: [expect.any(String)] })],
    });
    expect(userService.updateEmail).not.toHaveBeenCalled();
  });

  test('answers 409 EMAIL_TAKEN for an email another user has', async () => {
    userService.updateEmail.mockImplementation(async () =>
      err<never, EmailTaken>({ type: 'EMAIL_TAKEN' })
    );

    const response = await putEmail(setting);

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      code: 'EMAIL_TAKEN',
      message: 'User with this email already exists',
    });
  });

  test('answers 401 INVALID_ACCESS_TOKEN for a valid access token whose user no longer exists', async () => {
    userService.updateEmail.mockImplementation(async () =>
      err<never, UserNotFound>({ type: 'USER_NOT_FOUND' })
    );

    const response = await putEmail(setting);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' });
  });

  test('answers 401 MISSING_ACCESS_TOKEN without an Authorization header, without changing the email', async () => {
    const response = await request(app).put('/me/email').send(setting);

    expect(response.status).toBe(401);
    expect(response.body.code).toBe('MISSING_ACCESS_TOKEN');
    expect(userService.updateEmail).not.toHaveBeenCalled();
  });
});

describe('DELETE /me', () => {
  const clearedCookie =
    'refreshToken=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; samesite=strict; httponly';

  beforeEach(() => {
    userService.deleteAccount.mockImplementation(async () => ok(undefined));
  });

  test('deletes the signed-in user, clears the refresh token cookie and returns 204', async () => {
    const response = await request(app)
      .delete('/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ password: 'secret-1' });

    expect(response.status).toBe(204);
    expect(response.headers['set-cookie']).toEqual([clearedCookie]);
    expect(userService.deleteAccount).toHaveBeenCalledExactlyOnceWith(7, 'secret-1');
  });

  test("drops the body fields the schema doesn't define", async () => {
    await request(app)
      .delete('/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ password: 'secret-1', name: 'maria' });

    expect(userService.deleteAccount).toHaveBeenCalledExactlyOnceWith(7, 'secret-1');
  });

  test.each([
    ['no body', undefined],
    ['no password', { name: 'ivan' }],
    ['an empty password', { password: '' }],
    ['a password that is not a string', { password: 42 }],
  ])('answers 400 INVALID_BODY for %s, without deleting', async (_, invalidBody) => {
    const response = await request(app)
      .delete('/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send(invalidBody);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      code: 'INVALID_BODY',
      message: 'Invalid body',
      issues: [expect.objectContaining({ path: ['password'] })],
    });
    expect(userService.deleteAccount).not.toHaveBeenCalled();
  });

  test('answers 400 INVALID_JSON for a body that is not valid JSON, without deleting', async () => {
    const response = await request(app)
      .delete('/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('Content-Type', 'application/json')
      .send('{"password":');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ code: 'INVALID_JSON', message: 'The body is not valid JSON' });
    expect(userService.deleteAccount).not.toHaveBeenCalled();
  });

  test('answers 403 WRONG_PASSWORD for a wrong password, and keeps the cookie', async () => {
    userService.deleteAccount.mockImplementation(async () =>
      err<never, WrongPassword>({ type: 'WRONG_PASSWORD' })
    );

    const response = await request(app)
      .delete('/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ password: 'wrong-password' });

    expect(response.status).toBe(403);
    expect(response.body).toEqual({ code: 'WRONG_PASSWORD', message: 'Password is incorrect' });
    expect(response.headers['set-cookie']).toBeUndefined();
  });

  test('answers 401 INVALID_ACCESS_TOKEN for a valid access token whose user no longer exists', async () => {
    userService.deleteAccount.mockImplementation(async () =>
      err<never, UserNotFound>({ type: 'USER_NOT_FOUND' })
    );

    const response = await request(app)
      .delete('/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ password: 'secret-1' });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' });
  });

  test('answers 401 MISSING_ACCESS_TOKEN without an Authorization header, without deleting', async () => {
    const response = await request(app).delete('/me').send({ password: 'secret-1' });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      code: 'MISSING_ACCESS_TOKEN',
      message: 'Missing or malformed Authorization header',
    });
    expect(userService.deleteAccount).not.toHaveBeenCalled();
  });

  test('answers an unexpected error with a generic 500', async () => {
    vi.spyOn(logger, 'error').mockImplementation(() => logger);
    userService.deleteAccount.mockImplementation(async () => {
      throw new Error('connection lost');
    });

    const response = await request(app)
      .delete('/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ password: 'secret-1' });

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  });
});
