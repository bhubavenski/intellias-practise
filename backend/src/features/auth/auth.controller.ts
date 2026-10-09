import Router, { type RouterMiddleware } from '@koa/router';
import type { Context } from 'koa';
import { err, ok, safeTry } from 'neverthrow';
import type { z } from 'zod';
import type { DuplicateKey } from '../../lib/repo/index.js';
import type { UserNotFound } from '../user/index.js';
import { authSchema } from './auth.schema.js';
import type { AuthService, WrongPassword } from './auth.service.js';
import { verifyToken, type TokenPayload } from './tokens.js';

const REFRESH_TOKEN_COOKIE = 'refreshToken';
const REFRESH_TOKEN_COOKIE_OPTIONS = { httpOnly: true, sameSite: 'strict' } as const;

type InvalidBody = { type: 'INVALID_BODY'; issues: z.core.$ZodIssue[] };

type LoginError =
  | InvalidBody
  | UserNotFound
  | WrongPassword
  | DuplicateKey<'name'>;

function parseBody<T extends z.ZodType>(body: unknown, schema: T) {
  const parsed = schema.safeParse(body);
  return parsed.success
    ? ok(parsed.data)
    : err<never, InvalidBody>({
        type: 'INVALID_BODY',
        issues: parsed.error.issues,
      });
}

function sendLoginError(ctx: Context, error: LoginError) {
  switch (error.type) {
    case 'INVALID_BODY':
      ctx.status = 400;
      ctx.body = { error: error.issues };
      return;
    case 'USER_NOT_FOUND':
    case 'WRONG_PASSWORD':
      ctx.status = 401;
      ctx.body = { errorMessage: 'Wrong name or password' };
      return;
    case 'DUPLICATE_KEY':
      ctx.status = 409;
      ctx.body = {
        errorMessage:
          error.key === 'name'
            ? 'User with this name already exists'
            : 'User already exists',
      };
      return;
    default: {
      const unhandled: never = error;
      throw new Error('Unhandled auth error', { cause: unhandled });
    }
  }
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
      return ctx.throw(401, 'Missing or malformed Authorization header');
    }

    const verified = verifyToken(token, 'access', jwtSecret);
    
    if (verified.isErr()) {
      return ctx.throw(
        401,
        verified.error.type === 'TOKEN_EXPIRED' ? 'Access token expired' : 'Invalid access token'
      );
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
      (error) => sendLoginError(ctx, error)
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
      (error) => {
        if (error.type === 'INVALID_BODY') {
          ctx.status = 400;
          ctx.body = {
            error: 'Invalid body',
          };
        } else {
          ctx.status = 401;
          ctx.body = {
            error: 'Username or password is incorrect',
          };
        }
      }
    );
  });

  router.post('/refresh', async (ctx) => {
    const refreshToken = ctx.cookies.get(REFRESH_TOKEN_COOKIE);
    if (!refreshToken) {
      ctx.status = 401;
      ctx.body = { errorMessage: 'Missing refresh token' };
      return;
    }

    const result = await service.refresh(refreshToken);

    result.match(
      (tokens) => {
        ctx.status = 200;
        ctx.body = { accessToken: tokens.accessToken };
      },
      (error) => {
        ctx.status = 401;
        ctx.body = {
          errorMessage:
            error.type === 'TOKEN_EXPIRED' ? 'Refresh token expired' : 'Invalid refresh token',
        };
      }
    );
  });

  router.post('/signout', async (ctx) => {
    const refreshToken = ctx.cookies.get(REFRESH_TOKEN_COOKIE);
    if (refreshToken) await service.signout(refreshToken);

    ctx.cookies.set(REFRESH_TOKEN_COOKIE, null, REFRESH_TOKEN_COOKIE_OPTIONS);
    ctx.status = 204;
   });

  return router;
}
