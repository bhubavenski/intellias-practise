import Router, { type RouterMiddleware } from '@koa/router';
import type { Context } from 'koa';
import { safeTry } from 'neverthrow';
import { z } from 'zod';
import {
  addToLogContext,
  getCurrentLogger,
} from '../../lib/middleware/global-logger.ts';
import {
  createRateLimit,
  type RateLimit,
} from '../../lib/middleware/rate-limit.ts';
import { parseBody, type InvalidBody } from '../../lib/parse-body.ts';
import type { ServiceError } from '../../lib/service-error.ts';
import { credentialsSchema, registrationSchema } from './auth.schema.js';
import type { AuthService } from './auth.service.js';
import { verifyToken, type TokenPayload } from './tokens.js';

const REFRESH_TOKEN_COOKIE = 'refreshToken';

const LOG_SOURCE = { file: 'auth.controller.ts' };
const REFRESH_TOKEN_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'strict',
} as const;

/** /refresh and /signout take no body: an object's fields are ignored, and anything else is invalid. */
const noBodySchema = z.object({});

/** Answers with the error body packages/openapi/openapi.yaml gives each error. */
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

function sendUnauthorized(ctx: Context, code: string, message: string) {
  ctx.status = 401;
  ctx.body = { code, message };
}

function setRefreshTokenCookie(
  ctx: Context,
  refreshToken: { token: string; expiresAt: Date }
) {
  ctx.cookies.set(REFRESH_TOKEN_COOKIE, refreshToken.token, {
    ...REFRESH_TOKEN_COOKIE_OPTIONS,
    expires: refreshToken.expiresAt,
  });
}

export function clearRefreshTokenCookie(ctx: Context): void {
  ctx.cookies.set(REFRESH_TOKEN_COOKIE, null, REFRESH_TOKEN_COOKIE_OPTIONS);
}

/** Reads `Authorization: Bearer <access token>`, sets `ctx.state.auth` and calls `next()`; answers 401 otherwise. */
export function createAuthMiddleware(
  jwtSecret: string
): RouterMiddleware<AuthState> {
  return async (ctx, next) => {
    const [scheme, token] = ctx.get('Authorization').split(' ');

    if (scheme?.toLowerCase() !== 'bearer' || !token) {
      return sendUnauthorized(
        ctx,
        'MISSING_ACCESS_TOKEN',
        'Missing or malformed Authorization header'
      );
    }

    const verified = verifyToken(token, 'access', jwtSecret);
    if (verified.isErr()) {
      if (verified.error.type === 'TOKEN_EXPIRED') {
        return sendUnauthorized(
          ctx,
          'ACCESS_TOKEN_EXPIRED',
          'Access token expired'
        );
      }
      return sendUnauthorized(
        ctx,
        'INVALID_ACCESS_TOKEN',
        'Invalid access token'
      );
    }

    ctx.state.auth = {
      userId: Number(verified.value.sub),
      token: verified.value,
    };
    addToLogContext({ userId: ctx.state.auth.userId });
    await next();
  };
}

export function createAuthRouter(authService: AuthService, rateLimit: RateLimit): Router {
  const router = new Router();

  router.post('/register', createRateLimit(rateLimit), async (ctx) => {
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

  router.post('/signin', createRateLimit(rateLimit), async (ctx) => {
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

export type AuthState = { auth: { userId: number; token: TokenPayload } };

type AuthError = InvalidBody | ServiceError<AuthService>;
