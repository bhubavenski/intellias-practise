import Router from '@koa/router';
import {
  createAuthMiddleware,
  globalExceptionHandler,
  logger,
  type AuthState,
} from '@library-community/service-lib';
import Koa from 'koa';
import { err, ok } from 'neverthrow';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import { makeJwtKeys } from '../../../../test/jwt-keys.ts';
import { CONFIG } from '../../../config.ts';
import { createApp } from '../../../create-app.ts';
import { redis } from '../../../redis.ts';
import type { EmailTaken, NameTaken, UserNotFound, WrongPassword } from '../../user/index.ts';
import type { AuthRateLimits } from '../auth.controller.ts';
import type { AuthService } from '../auth.service.ts';
import { createAccessToken, createRefreshToken } from '../tokens.ts';

let authService: Mocked<AuthService>;
let app: ReturnType<Koa['callback']>;

beforeEach(() => {
  authService = {
    register: vi.fn(),
    signin: vi.fn(),
    refresh: vi.fn(),
    signout: vi.fn(),
  };
  app = createApp({ authService }).callback();
});

const body = { name: 'ivan', password: 'secret-1' };
const registration = { ...body, email: 'Ivan.Petrov@Example.com' };
const expiresAt = new Date('2026-10-15T12:00:00Z');
const tokens = { accessToken: 'access-token', refreshToken: { token: 'refresh-token', expiresAt } };
const refreshTokenCookie = `refreshToken=refresh-token; path=/; expires=${expiresAt.toUTCString()}; samesite=strict; httponly`;

describe('POST /register', () => {
  test('returns 201 with the user, without its password, and the access token, and sets the refresh token cookie', async () => {
    authService.register.mockImplementation(async (user) => ok({ user: { ...user, id: 1 }, ...tokens }));

    const response = await request(app).post('/register').send(registration);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ user: { id: 1, name: body.name }, accessToken: 'access-token' });
    expect(response.headers['set-cookie']).toEqual([refreshTokenCookie]);
  });

  test("drops the body fields the schema doesn't define", async () => {
    authService.register.mockImplementation(async (user) => ok({ user: { ...user, id: 1 }, ...tokens }));

    await request(app).post('/register').send({ ...registration, role: 'admin' });

    expect(authService.register).toHaveBeenCalledExactlyOnceWith(registration);
  });

  test.each([
    ['an empty body', {}],
    ['no name', { password: 'secret-1', email: registration.email }],
    ['no password', { name: 'ivan', email: registration.email }],
    ['no email', body],
    ['an empty name', { ...registration, name: '' }],
    ['an empty password', { ...registration, password: '' }],
    ['a name that is not a string', { ...registration, name: 42 }],
    ['an email that is not an address', { ...registration, email: 'ivan.petrov' }],
    ['an email over 254 characters', { ...registration, email: `ivan@${'a'.repeat(246)}.com` }],
  ])('returns 400 for %s, without registering', async (_, invalidBody) => {
    const response = await request(app).post('/register').send(invalidBody);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      code: 'INVALID_BODY',
      message: 'Invalid body',
      issues: expect.arrayContaining([expect.objectContaining({ path: expect.any(Array) })]),
    });
    expect(authService.register).not.toHaveBeenCalled();
  });

  test.each([
    ['under 8 characters', 'secret1', 'Use at least 8 characters'],
    ['without a letter', '12345678', 'Add a letter'],
    ['without a digit', 'password', 'Add a digit'],
  ])(
    'returns 400 for a password %s, with the rule it breaks, without registering',
    async (_, password, message) => {
      const response = await request(app).post('/register').send({ ...registration, password });

      expect(response.status).toBe(400);
      expect(response.body.issues).toEqual([expect.objectContaining({ path: ['password'], message })]);
      expect(authService.register).not.toHaveBeenCalled();
    }
  );

  test.each([
    ['with a space', 'ivan petrov', 'Use only letters, without spaces, digits or symbols'],
    ['with a digit', 'ivan2', 'Use only letters, without spaces, digits or symbols'],
    ['with a symbol', 'ivan_petrov', 'Use only letters, without spaces, digits or symbols'],
    ['made of an emoji', '📚', 'Use only letters, without spaces, digits or symbols'],
    ['over 50 letters', 'a'.repeat(51), 'Use up to 50 letters'],
  ])(
    'returns 400 for a name %s, with the rule it breaks, without registering',
    async (_, name, message) => {
      const response = await request(app).post('/register').send({ ...registration, name });

      expect(response.status).toBe(400);
      expect(response.body.issues).toEqual([expect.objectContaining({ path: ['name'], message })]);
      expect(authService.register).not.toHaveBeenCalled();
    }
  );

  test('registers with a name of 50 letters', async () => {
    authService.register.mockImplementation(async (user) => ok({ user: { ...user, id: 1 }, ...tokens }));

    const response = await request(app)
      .post('/register')
      .send({ ...registration, name: 'a'.repeat(50) });

    expect(response.status).toBe(201);
  });

  test('registers with a password in another alphabet', async () => {
    authService.register.mockImplementation(async (user) => ok({ user: { ...user, id: 1 }, ...tokens }));

    const response = await request(app)
      .post('/register')
      .send({ ...registration, password: 'парола-1' });

    expect(response.status).toBe(201);
  });

  test.each<NameTaken | EmailTaken>([{ type: 'NAME_TAKEN' }, { type: 'EMAIL_TAKEN' }])(
    'returns 409 USER_TAKEN for $type',
    async (error) => {
      authService.register.mockImplementation(async () => err(error));

      const response = await request(app).post('/register').send(registration);

      expect(response.status).toBe(409);
      expect(response.body).toEqual({
        code: 'USER_TAKEN',
        message: 'User with this name or email already exists',
      });
    }
  );

  test('returns 400 for a body that is not valid JSON, without registering', async () => {
    const response = await request(app)
      .post('/register')
      .set('Content-Type', 'application/json')
      .send('{"name": "ivan",');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ code: 'INVALID_JSON', message: 'The body is not valid JSON' });
    expect(authService.register).not.toHaveBeenCalled();
  });

  test('answers an unexpected error with a generic 500', async () => {
    vi.spyOn(logger, 'error').mockImplementation(() => logger);
    authService.register.mockImplementation(async () => {
      throw new Error('connection lost');
    });

    const response = await request(app).post('/register').send(registration);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  });
});

describe('POST /signin', () => {
  test('returns 200 with the access token, and sets the refresh token in an httpOnly cookie', async () => {
    authService.signin.mockImplementation(async () => ok(tokens));

    const response = await request(app).post('/signin').send(body);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ accessToken: 'access-token' });
    expect(response.headers['set-cookie']).toEqual([refreshTokenCookie]);
    expect(authService.signin).toHaveBeenCalledExactlyOnceWith(body);
  });

  test('makes the cookie Secure when the browser sent the request over HTTPS', async () => {
    authService.signin.mockImplementation(async () => ok(tokens));

    const response = await request(app)
      .post('/signin')
      .set('X-Forwarded-Proto', 'https')
      .send(body);

    expect(response.status).toBe(200);
    expect(response.headers['set-cookie']).toEqual([
      `refreshToken=refresh-token; path=/; expires=${expiresAt.toUTCString()}; samesite=strict; secure; httponly`,
    ]);
  });

  test('signs in with a password that registering would reject', async () => {
    authService.signin.mockImplementation(async () => ok(tokens));

    const response = await request(app).post('/signin').send({ ...body, password: '123' });

    expect(response.status).toBe(200);
    expect(authService.signin).toHaveBeenCalledExactlyOnceWith({ ...body, password: '123' });
  });

  test('signs in with a name that registering would reject', async () => {
    authService.signin.mockImplementation(async () => ok(tokens));

    const response = await request(app).post('/signin').send({ ...body, name: 'ivan petrov' });

    expect(response.status).toBe(200);
    expect(authService.signin).toHaveBeenCalledExactlyOnceWith({ ...body, name: 'ivan petrov' });
  });

  test('answers 400 INVALID_BODY with the issues for an invalid body, without signing in', async () => {
    const response = await request(app).post('/signin');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      code: 'INVALID_BODY',
      message: 'Invalid body',
      issues: [
        expect.objectContaining({ path: ['name'] }),
        expect.objectContaining({ path: ['password'] }),
      ],
    });
    expect(authService.signin).not.toHaveBeenCalled();
  });

  test.each<UserNotFound | WrongPassword>([
    { type: 'USER_NOT_FOUND' },
    { type: 'WRONG_PASSWORD' },
  ])('returns the same 401 for $type', async (error) => {
    authService.signin.mockImplementation(async () => err(error));

    const response = await request(app).post('/signin').send(body);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      code: 'WRONG_CREDENTIALS',
      message: 'Username or password is incorrect',
    });
  });

  test('answers an unexpected error with a generic 500', async () => {
    vi.spyOn(logger, 'error').mockImplementation(() => logger);
    authService.signin.mockImplementation(async () => {
      throw new Error('connection lost');
    });

    const response = await request(app).post('/signin').send(body);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  });
});

describe('POST /refresh', () => {
  test('returns 200 with a new access token for the refresh token cookie', async () => {
    authService.refresh.mockImplementation(async () => ok({ accessToken: 'new-access-token' }));

    const response = await request(app)
      .post('/refresh')
      .set('Cookie', 'refreshToken=refresh-token');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ accessToken: 'new-access-token' });
    expect(authService.refresh).toHaveBeenCalledExactlyOnceWith('refresh-token');
  });

  test('returns 401 without the refresh token cookie, without refreshing', async () => {
    const response = await request(app).post('/refresh');

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      code: 'MISSING_REFRESH_TOKEN',
      message: 'Missing refresh token',
    });
    expect(authService.refresh).not.toHaveBeenCalled();
  });

  test.each([
    ['TOKEN_EXPIRED' as const, 'REFRESH_TOKEN_EXPIRED', 'Refresh token expired'],
    ['TOKEN_INVALID' as const, 'INVALID_REFRESH_TOKEN', 'Invalid refresh token'],
  ])('returns 401 for %s, with the code %s', async (type, code, message) => {
    authService.refresh.mockImplementation(async () => err({ type }));

    const response = await request(app)
      .post('/refresh')
      .set('Cookie', 'refreshToken=refresh-token');

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ code, message });
  });
});

describe.each(['/refresh', '/signout'])('POST %s takes no body', (path) => {
  beforeEach(() => {
    authService.refresh.mockImplementation(async () => ok({ accessToken: 'new-access-token' }));
    authService.signout.mockImplementation(async () => {});
  });

  test('returns 400 INVALID_BODY for a body that isn’t a JSON object, without going on', async () => {
    const response = await request(app)
      .post(path)
      .set('Cookie', 'refreshToken=refresh-token')
      .send([1, 2]);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      code: 'INVALID_BODY',
      message: 'Invalid body',
      issues: [expect.objectContaining({ code: 'invalid_type', path: [] })],
    });
    expect(authService.refresh).not.toHaveBeenCalled();
    expect(authService.signout).not.toHaveBeenCalled();
  });

  test('ignores the fields of an object', async () => {
    const response = await request(app)
      .post(path)
      .set('Cookie', 'refreshToken=refresh-token')
      .send({ anything: 'goes' });

    expect(response.status).toBeLessThan(300);
  });

  test('returns 400 INVALID_JSON for a body that isn’t JSON', async () => {
    const response = await request(app)
      .post(path)
      .set('Content-Type', 'application/json')
      .send('{"anything":');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ code: 'INVALID_JSON', message: 'The body is not valid JSON' });
  });
});

describe('POST /signout', () => {
  const clearedCookie = 'refreshToken=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; samesite=strict; httponly';

  test('revokes the refresh token from the cookie, clears the cookie and returns 204', async () => {
    authService.signout.mockImplementation(async () => {});

    const response = await request(app)
      .post('/signout')
      .set('Cookie', 'refreshToken=refresh-token');

    expect(response.status).toBe(204);
    expect(response.headers['set-cookie']).toEqual([clearedCookie]);
    expect(authService.signout).toHaveBeenCalledExactlyOnceWith('refresh-token');
  });

  test('returns 204 without a cookie, with nothing to revoke', async () => {
    const response = await request(app).post('/signout');

    expect(response.status).toBe(204);
    expect(response.headers['set-cookie']).toEqual([clearedCookie]);
    expect(authService.signout).not.toHaveBeenCalled();
  });

  test('clears the cookie as Secure when the browser sent the request over HTTPS', async () => {
    authService.signout.mockImplementation(async () => {});

    const response = await request(app)
      .post('/signout')
      .set('X-Forwarded-Proto', 'https')
      .set('Cookie', 'refreshToken=refresh-token');

    expect(response.status).toBe(204);
    expect(response.headers['set-cookie']).toEqual([
      'refreshToken=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; samesite=strict; secure; httponly',
    ]);
  });
});

describe('rate limit', () => {
  let authRateLimits: AuthRateLimits;
  let limitedApp: Koa;

  beforeEach(() => {
    authService.register.mockImplementation(async (user) => ok({ user: { ...user, id: 1 }, ...tokens }));
    authService.signin.mockImplementation(async () => ok(tokens));
    // A prefix of its own, so that the test starts from no counts in the shared Redis
    authRateLimits = {
      registerMax: 2,
      signinMax: 2,
      signinPerAddressMax: 4,
      windowMs: 60_000,
      redis,
      keyPrefix: `rate-limit-test:${randomUUID()}`,
    };
    limitedApp = createApp({ authService }, authRateLimits);
  });

  function post(path: string, name = registration.name) {
    return request(limitedApp.callback()).post(path).send({ ...registration, name });
  }

  async function postUpTo(max: number, path: string) {
    for (let sent = 0; sent < max; sent++) await post(path);
  }

  describe.each<{
    path: string;
    serviceCall: keyof AuthService;
    status: number;
    max: 'registerMax' | 'signinMax';
  }>([
    { path: '/register', serviceCall: 'register', status: 201, max: 'registerMax' },
    { path: '/signin', serviceCall: 'signin', status: 200, max: 'signinMax' },
  ])('POST $path', ({ path, serviceCall, status, max }) => {
    test('answers 429 TOO_MANY_REQUESTS with Retry-After over the limit, without calling the service', async () => {
      await postUpTo(authRateLimits[max], path);

      const response = await post(path);

      expect(response.status).toBe(429);
      expect(response.body).toEqual({ code: 'TOO_MANY_REQUESTS', message: expect.any(String) });
      const retryAfterSeconds = Number(response.headers['retry-after']);
      expect(retryAfterSeconds).toBeGreaterThan(0);
      expect(retryAfterSeconds).toBeLessThanOrEqual(authRateLimits.windowMs / 1000);
      expect(authService[serviceCall]).toHaveBeenCalledTimes(authRateLimits[max]);
    });

    test('lets the client in again once its window has passed', async () => {
      // A real window of a second: the Redis store reads the time from process.hrtime when it
      // loads, which fake timers can't move forward.
      const oneSecond = 1_000;
      limitedApp = createApp({ authService }, { ...authRateLimits, windowMs: oneSecond });
      await postUpTo(authRateLimits[max], path);
      const overTheLimit = await post(path);
      await new Promise((resolve) => setTimeout(resolve, oneSecond + 100));
      const inTheNextWindow = await post(path);

      expect(overTheLimit.status).toBe(429);
      expect(inTheNextWindow.status).toBe(status);
    });

    test('keeps letting other client addresses in while one is over the limit', async () => {
      await postUpTo(authRateLimits[max], path);

      const sameClient = await post(path);
      const otherClient = await post(path).set('X-Forwarded-For', '203.0.113.7');

      expect(sameClient.status).toBe(429);
      expect(otherClient.status).toBe(status);
    });
  });

  describe('POST /signin', () => {
    test('keeps letting other account names in from an address where one name is over the limit', async () => {
      await postUpTo(authRateLimits.signinMax, '/signin');

      const sameName = await post('/signin');
      const otherName = await post('/signin', 'maria');

      expect(sameName.status).toBe(429);
      expect(otherName.status).toBe(200);
    });

    test('answers 429 to an address over the per-address limit, whatever names it sends', async () => {
      for (let sent = 0; sent < authRateLimits.signinPerAddressMax; sent++) {
        await post('/signin', `reader${sent}`);
      }

      const withANewName = await post('/signin', 'maria');

      expect(withANewName.status).toBe(429);
      expect(authService.signin).toHaveBeenCalledTimes(authRateLimits.signinPerAddressMax);
    });

    test('counts the requests without a name together, apart from the named ones', async () => {
      const withoutAName = { password: 'secret-1' };
      for (let sent = 0; sent < authRateLimits.signinMax; sent++) {
        await request(limitedApp.callback()).post('/signin').send(withoutAName);
      }

      const overTheLimit = await request(limitedApp.callback()).post('/signin').send(withoutAName);
      const withAName = await post('/signin');

      expect(overTheLimit.status).toBe(429);
      expect(withAName.status).toBe(200);
    });
  });

  test('counts a client by the last address in X-Forwarded-For, which the gateway sets', async () => {
    const gatewaySetAddress = '203.0.113.7';
    for (let sent = 0; sent < authRateLimits.signinMax; sent++) {
      await post('/signin').set('X-Forwarded-For', gatewaySetAddress);
    }

    const withAnAddressOfItsOwn = await post('/signin').set(
      'X-Forwarded-For',
      `198.51.100.1, ${gatewaySetAddress}`
    );

    expect(withAnAddressOfItsOwn.status).toBe(429);
  });

  test('counts POST /register and POST /signin on their own', async () => {
    await postUpTo(authRateLimits.registerMax, '/register');

    const response = await post('/signin');

    expect(response.status).toBe(200);
  });

  test("exposes Retry-After to the docs site's origin", async () => {
    await postUpTo(authRateLimits.signinMax, '/signin');
    // vitest.config.ts sets DOCS_ORIGIN.
    const docsOrigin = CONFIG.DOCS_ORIGIN as string;

    const response = await post('/signin').set('Origin', docsOrigin);

    expect(response.status).toBe(429);
    expect(response.headers['access-control-allow-origin']).toBe(docsOrigin);
    expect(response.headers['access-control-expose-headers']).toContain('Retry-After');
  });
});

describe('auth middleware', () => {
  const JWT_KEYS = makeJwtKeys();

  function protectedApp() {
    const router = new Router<AuthState>();
    router.get('/me', createAuthMiddleware(JWT_KEYS.publicKey), (ctx) => {
      ctx.body = ctx.state.auth;
    });
    const app = new Koa();
    app.use(globalExceptionHandler);
    app.use(router.routes());
    return app.callback();
  }

  test('sets the user id and the verified token on ctx.state and lets the request through', async () => {
    const accessToken = createAccessToken(7, JWT_KEYS.privateKey);

    const response = await request(protectedApp())
      .get('/me')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      userId: 7,
      token: expect.objectContaining({ sub: '7', type: 'access', iss: 'my-app' }),
    });
  });

  test.each([
    ['no Authorization header', undefined],
    ['another scheme', 'Basic dXNlcjpwYXNz'],
    ['a scheme without a token', 'Bearer'],
  ])('answers 401 for %s', async (_, header) => {
    const req = request(protectedApp()).get('/me');

    const response = await (header === undefined ? req : req.set('Authorization', header));

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      code: 'MISSING_ACCESS_TOKEN',
      message: 'Missing or malformed Authorization header',
    });
  });

  test('answers 401 for a refresh token sent as the access token', async () => {
    const { token: refreshToken } = createRefreshToken(7, JWT_KEYS.privateKey);

    const response = await request(protectedApp())
      .get('/me')
      .set('Authorization', `Bearer ${refreshToken}`);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' });
  });

  test("answers 401 for an access token signed with another key pair's private key", async () => {
    const accessToken = createAccessToken(7, makeJwtKeys().privateKey);

    const response = await request(protectedApp())
      .get('/me')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' });
  });

  test('answers 401 for an expired access token', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const accessToken = createAccessToken(7, JWT_KEYS.privateKey);
    vi.setSystemTime(Date.now() + 16 * 60_000);

    const response = await request(protectedApp())
      .get('/me')
      .set('Authorization', `Bearer ${accessToken}`);
    vi.useRealTimers();

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ code: 'ACCESS_TOKEN_EXPIRED', message: 'Access token expired' });
  });
});
