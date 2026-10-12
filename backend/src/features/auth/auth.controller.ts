import Router, { type RouterMiddleware } from '@koa/router';
import type { Context } from 'koa';
import { err, ok, safeTry } from 'neverthrow';
import { z } from 'zod';
import type { DuplicateKey } from '../../lib/repo/index.js';
import type { UserNotFound } from '../user/index.js';
import { authSchema } from './auth.schema.js';
import type { AuthService, WrongPassword } from './auth.service.js';
import { verifyToken, type TokenExpired, type TokenInvalid, type TokenPayload } from './tokens.js';

const REFRESH_TOKEN_COOKIE = 'refreshToken';
const REFRESH_TOKEN_COOKIE_OPTIONS = { httpOnly: true, sameSite: 'strict' } as const;

type InvalidBody = { type: 'INVALID_BODY'; issues: z.core.$ZodIssue[] };

type AuthError =
  | InvalidBody
  | UserNotFound
  | WrongPassword
  | DuplicateKey<'name'>
  | TokenExpired
  | TokenInvalid;

/** /refresh and /signout take no body: an object's fields are ignored, and anything else is invalid. */
const noBodySchema = z.object({});

function parseBody<T extends z.ZodType>(body: unknown, schema: T) {
  const parsed = schema.safeParse(body);
  return parsed.success
    ? ok(parsed.data)
    : err<never, InvalidBody>({
        type: 'INVALID_BODY',
        issues: parsed.error.issues,
      });
}

/** Answers with the error body openapi/openapi.yaml gives each error. */
function sendAuthError(ctx: Context, error: AuthError) {
  switch (error.type) {
    case 'INVALID_BODY':
      ctx.status = 400;
      ctx.body = { code: 'INVALID_BODY', message: 'Invalid body', issues: error.issues };
      return;
    case 'USER_NOT_FOUND':
    case 'WRONG_PASSWORD':
      ctx.status = 401;
      ctx.body = { code: 'WRONG_CREDENTIALS', message: 'Username or password is incorrect' };
      return;
    case 'DUPLICATE_KEY':
      // `name` is the user's only unique key, also when the catalog is too stale to say so.
      ctx.status = 409;
      ctx.body = { code: 'NAME_TAKEN', message: 'User with this name already exists' };
      return;
    case 'TOKEN_EXPIRED':
      ctx.status = 401;
      ctx.body = { code: 'REFRESH_TOKEN_EXPIRED', message: 'Refresh token expired' };
      return;
    case 'TOKEN_INVALID':
      ctx.status = 401;
      ctx.body = { code: 'INVALID_REFRESH_TOKEN', message: 'Invalid refresh token' };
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

function setRefreshTokenCookie(ctx: Context, refreshToken: { token: string; expiresAt: Date }) {
  ctx.cookies.set(REFRESH_TOKEN_COOKIE, refreshToken.token, {
    ...REFRESH_TOKEN_COOKIE_OPTIONS,
    expires: refreshToken.expiresAt,
  });
}

export type AuthState = { auth: { userId: number; token: TokenPayload } };

/** Reads `Authorization: Bearer <access token>`, sets `ctx.state.auth` and calls `next()`; answers 401 otherwise. */
export function createAuthMiddleware(jwtSecret: string): RouterMiddleware<AuthState> {
  return async (ctx, next) => {
    const [scheme, token] = ctx.get('Authorization').split(' ');
    if (scheme?.toLowerCase() !== 'bearer' || !token) {
      return sendUnauthorized(ctx, 'MISSING_ACCESS_TOKEN', 'Missing or malformed Authorization header');
    }

    const verified = verifyToken(token, 'access', jwtSecret);
    if (verified.isErr()) {
      if (verified.error.type === 'TOKEN_EXPIRED') {
        return sendUnauthorized(ctx, 'ACCESS_TOKEN_EXPIRED', 'Access token expired');
      }
      return sendUnauthorized(ctx, 'INVALID_ACCESS_TOKEN', 'Invalid access token');
    }

    ctx.state.auth = { userId: Number(verified.value.sub), token: verified.value };
    await next();
  };
}

export function createAuthRouter(service: AuthService) {
  const router = new Router();

  router.post('/register', async (ctx) => {
    const logicResult = await safeTry(async function* () {
      const body = yield* parseBody(ctx.request.body, authSchema);
      return await service.register(body);
    });

    logicResult.match(
      ({ user, accessToken, refreshToken }) => {
        setRefreshTokenCookie(ctx, refreshToken);
        ctx.status = 201;
        ctx.body = {
          user: { id: user.id, name: user.name },
          accessToken,
        };
      },
      (error) => sendAuthError(ctx, error)
    );
  });

  router.post('/signin', async (ctx) => {
    const logicResult = await safeTry(async function* () {
      const body = yield* parseBody(ctx.request.body, authSchema);
      return await service.signin(body);
    });

    logicResult.match(
      (tokens) => {
        setRefreshTokenCookie(ctx, tokens.refreshToken);
        ctx.status = 200;
        ctx.body = { accessToken: tokens.accessToken };
      },
      (error) => sendAuthError(ctx, error)
    );
  });

  router.post('/refresh', async (ctx) => {
    const body = parseBody(ctx.request.body, noBodySchema);
    if (body.isErr()) return sendAuthError(ctx, body.error);

    const refreshToken = ctx.cookies.get(REFRESH_TOKEN_COOKIE);
    if (!refreshToken) {
      ctx.status = 401;
      ctx.body = { code: 'MISSING_REFRESH_TOKEN', message: 'Missing refresh token' };
      return;
    }

    const result = await service.refresh(refreshToken);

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
    if (refreshToken) await service.signout(refreshToken);

    ctx.cookies.set(REFRESH_TOKEN_COOKIE, null, REFRESH_TOKEN_COOKIE_OPTIONS);
    ctx.status = 204;
  });

  return router;
}
