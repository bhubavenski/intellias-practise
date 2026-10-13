import type Koa from 'koa';
import { err, ok } from 'neverthrow';
import request from 'supertest';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import { CONFIG } from '../../../config.ts';
import { createApp } from '../../../create-app.ts';
import { logger } from '../../../lib/logger.ts';
import { createAccessToken } from '../../auth/tokens.ts';
import type { UserService } from '../user.service.ts';

let userService: Mocked<UserService>;
let app: ReturnType<Koa['callback']>;

beforeEach(() => {
  userService = {
    getUser: vi.fn(),
    getUserById: vi.fn(),
    createUser: vi.fn(),
    deleteAccount: vi.fn(),
  };
  app = createApp({ userService }).callback();
});

const accessToken = createAccessToken(7, CONFIG.JWT_SECRET);

describe('GET /me', () => {
  test('returns 200 with the user the access token was issued to', async () => {
    userService.getUserById.mockImplementation(async (id) => ok({ id, name: 'ivan' }));

    const response = await request(app).get('/me').set('Authorization', `Bearer ${accessToken}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ user: { id: 7, name: 'ivan' } });
    expect(userService.getUserById).toHaveBeenCalledExactlyOnceWith(7);
  });

  test('answers 401 INVALID_ACCESS_TOKEN for a valid access token whose user no longer exists', async () => {
    userService.getUserById.mockImplementation(async () => err({ type: 'USER_NOT_FOUND' }));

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
    expect(userService.getUserById).not.toHaveBeenCalled();
  });

  test('answers an unexpected error with a generic 500', async () => {
    vi.spyOn(logger, 'error').mockImplementation(() => logger);
    userService.getUserById.mockImplementation(async () => {
      throw new Error('connection lost');
    });

    const response = await request(app).get('/me').set('Authorization', `Bearer ${accessToken}`);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  });
});
