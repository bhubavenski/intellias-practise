import Router from '@koa/router';
import {
  addToLogContext,
  createRateLimit,
  getCurrentLogger,
  parseBody,
  type InvalidBody,
  type RateLimit,
  type ServiceError,
} from '@library-community/service-lib';
import type { Context } from 'koa';
import { safeTry } from 'neverthrow';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { credentialsSchema, registrationSchema } from './auth.schema.ts';
import type { AuthService } from './auth.service.ts';

const REFRESH_TOKEN_COOKIE = 'refreshToken';

const LOG_SOURCE = { file: 'auth.controller.ts' };
const REFRESH_TOKEN_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'strict',
} as const;

/**
 * The refresh token cookie's options for a request: the cookie is `Secure` when the browser sent
 * the request over HTTPS. Behind the gateway the API itself is reached over plain HTTP, so Koa
 * reads the browser's scheme from `X-Forwarded-Proto` (`app.proxy`), which Cloudflare sets in
 * production. Over plain HTTP, as on `http://localhost` in development, Koa refuses to set a
 * `Secure` cookie, so the cookie isn't `Secure` there.
 *
 * @example
 * // A request that reached the public site over HTTPS, with X-Forwarded-Proto: https
 * getRefreshTokenCookieOptions(ctx); // { httpOnly: true, sameSite: 'strict', secure: true }
 * @example
 * // A request to http://localhost:3000 in development
 * getRefreshTokenCookieOptions(ctx); // { httpOnly: true, sameSite: 'strict', secure: false }
 */
function getRefreshTokenCookieOptions(ctx: Context) {
  return { ...REFRESH_TOKEN_COOKIE_OPTIONS, secure: ctx.secure };
}

/** /refresh and /signout take no body: an object's fields are ignored, and anything else is invalid. */
const noBodySchema = z.object({});

/** Answers with the error body that the contract, apps/core-service/openapi.yaml, gives each error. */
function sendAuthError(ctx: Context, error: AuthError) {
  switch (error.type) {
    case 'INVALID_BODY':
      ctx.status = 400;
      ctx.body = {
        code: 'INVALID_BODY',
        message: 'Invalid body',
        issues: error.issues,
      };
      return;
    case 'USER_NOT_FOUND':
    case 'WRONG_PASSWORD':
      ctx.status = 401;
      ctx.body = {
        code: 'WRONG_CREDENTIALS',
        message: 'Username or password is incorrect',
      };
      return;
    case 'NAME_TAKEN':
    case 'EMAIL_TAKEN':
      ctx.status = 409;
      ctx.body = {
        code: 'USER_TAKEN',
        message: 'User with this name or email already exists',
      };
      return;
    case 'TOKEN_EXPIRED':
      ctx.status = 401;
      ctx.body = {
        code: 'REFRESH_TOKEN_EXPIRED',
        message: 'Refresh token expired',
      };
      return;
    case 'TOKEN_INVALID':
      ctx.status = 401;
      ctx.body = {
        code: 'INVALID_REFRESH_TOKEN',
        message: 'Invalid refresh token',
      };
      return;
    default: {
      const unhandled: never = error;
      throw new Error('Unhandled auth error', { cause: unhandled });
    }
  }
}

function setRefreshTokenCookie(
  ctx: Context,
  refreshToken: { token: string; expiresAt: Date }
) {
  ctx.cookies.set(REFRESH_TOKEN_COOKIE, refreshToken.token, {
    ...getRefreshTokenCookieOptions(ctx),
    expires: refreshToken.expiresAt,
  });
}

export function clearRefreshTokenCookie(ctx: Context): void {
  ctx.cookies.set(REFRESH_TOKEN_COOKIE, null, getRefreshTokenCookieOptions(ctx));
}

export function createAuthRouter(
  authService: AuthService,
  authRateLimits: AuthRateLimits
): Router {
  const router = new Router();
  const registerRateLimit = createRateLimit({
    ...authRateLimits,
    max: authRateLimits.registerMax,
    keyPrefix: `${authRateLimits.keyPrefix}:register`,
  });
  const signinPerAddressRateLimit = createRateLimit({
    ...authRateLimits,
    max: authRateLimits.signinPerAddressMax,
    keyPrefix: `${authRateLimits.keyPrefix}:signin-per-address`,
  });
  const signinRateLimit = createRateLimit({
    ...authRateLimits,
    max: authRateLimits.signinMax,
    keyPrefix: `${authRateLimits.keyPrefix}:signin`,
    getCounterKey: getSigninCounterKey,
  });

  router.post('/register', registerRateLimit, async (ctx) => {
    const logicResult = await safeTry(async function* () {
      const body = yield* parseBody(ctx.request.body, registrationSchema);
      return await authService.register(body);
    });

    logicResult.match(
      ({ user, accessToken, refreshToken }) => {
        addToLogContext({ userId: user.id });
        logInfo('User registered');
        setRefreshTokenCookie(ctx, refreshToken);
        ctx.status = 201;
        ctx.body = {
          user: { id: user.id, name: user.name },
          accessToken,
        };
      },
      (error) => {
        logRegisterConflict(error);
        sendAuthError(ctx, error);
      }
    );
  });

  router.post('/signin', signinPerAddressRateLimit, signinRateLimit, async (ctx) => {
    const logicResult = await safeTry(async function* () {
      const body = yield* parseBody(ctx.request.body, credentialsSchema);
      addToLogContext({ userName: body.name });
      return await authService.signin(body);
    });

    logicResult.match(
      (tokens) => {
        logInfo('User signed in');
        setRefreshTokenCookie(ctx, tokens.refreshToken);
        ctx.status = 200;
        ctx.body = { accessToken: tokens.accessToken };
      },
      (error) => {
        logSigninFailure(error);
        sendAuthError(ctx, error);
      }
    );
  });

  router.post('/refresh', async (ctx) => {
    const body = parseBody(ctx.request.body, noBodySchema);
    if (body.isErr()) return sendAuthError(ctx, body.error);

    const refreshToken = ctx.cookies.get(REFRESH_TOKEN_COOKIE);
    if (!refreshToken) {
      ctx.status = 401;
      ctx.body = {
        code: 'MISSING_REFRESH_TOKEN',
        message: 'Missing refresh token',
      };
      return;
    }

    const result = await authService.refresh(refreshToken);

    result.match(
      (tokens) => {
        ctx.status = 200;
        ctx.body = { accessToken: tokens.accessToken };
      },
      (error) => sendAuthError(ctx, error)
    );
  });

  router.post('/signout', async (ctx) => {
    const body = parseBody(ctx.request.body, noBodySchema);
    if (body.isErr()) return sendAuthError(ctx, body.error);

    const refreshToken = ctx.cookies.get(REFRESH_TOKEN_COOKIE);
    if (refreshToken) await authService.signout(refreshToken);
    logInfo('User signed out', { hadRefreshToken: refreshToken !== undefined });

    clearRefreshTokenCookie(ctx);
    ctx.status = 204;
  });

  return router;
}

function logInfo(message: string, fields: Record<string, unknown> = {}) {
  const { logger, logContext } = getCurrentLogger();
  logger.info(message, { source: LOG_SOURCE, context: { ...logContext, ...fields } });
}

/** Both reasons answer USER_TAKEN, so that the answer doesn't tell which names and emails exist. */
function logRegisterConflict(error: AuthError) {
  const isTaken = error.type === 'NAME_TAKEN' || error.type === 'EMAIL_TAKEN';
  if (!isTaken) return;

  logInfo('Registration conflict', { reason: error.type });
}

/** Both reasons answer WRONG_CREDENTIALS, so that the answer doesn't tell which names exist. */
function logSigninFailure(error: AuthError) {
  const isWrongCredentials = error.type === 'USER_NOT_FOUND' || error.type === 'WRONG_PASSWORD';
  if (!isWrongCredentials) return;

  const { logger, logContext } = getCurrentLogger();
  logger.warn('Sign-in failed', {
    source: LOG_SOURCE,
    context: { ...logContext, reason: error.type },
  });
}

/**
 * One count per account name and address. The name goes in hashed, so that the key stays short
 * however long the name is; a body without a name counts toward an empty name.
 */
function getSigninCounterKey(ctx: Context): string {
  const body = credentialsSchema.pick({ name: true }).safeParse(ctx.request.body);
  const name = body.success ? body.data.name : '';
  const nameHash = createHash('sha256').update(name).digest('base64url');

  return `${nameHash}:${ctx.ip}`;
}

export type AuthRateLimits = Omit<RateLimit, 'max' | 'getCounterKey'> & {
  /** POST /register requests from one address */
  registerMax: number;
  /** POST /signin requests for one account name from one address */
  signinMax: number;
  /** POST /signin requests from one address, whatever names they send */
  signinPerAddressMax: number;
};

type AuthError = InvalidBody | ServiceError<AuthService>;
