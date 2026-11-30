import type { RouterMiddleware } from '@koa/router';
import type { Context } from 'koa';
import { addToLogContext } from '../middleware/global-logger.ts';
import { verifyToken, type TokenPayload } from './tokens.ts';

/** Reads `Authorization: Bearer <access token>`, sets `ctx.state.auth` and calls `next()`; answers 401 otherwise. */
export function createAuthMiddleware(
  jwtPublicKey: string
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

    const verified = verifyToken(token, 'access', jwtPublicKey);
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

function sendUnauthorized(ctx: Context, code: string, message: string) {
  ctx.status = 401;
  ctx.body = { code, message };
}

export type AuthState = { auth: { userId: number; token: TokenPayload } };
