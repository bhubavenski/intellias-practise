import Router from '@koa/router';
import type { Context } from 'koa';
import type { ServiceError } from '../../lib/service-error.ts';
import { createAuthMiddleware, type AuthState } from '../auth/index.ts';
import type { UserService } from './user.service.ts';

type UserError = ServiceError<Pick<UserService, 'getUserById'>>;

function sendUserError(ctx: Context, error: UserError) {
  switch (error.type) {
    case 'USER_NOT_FOUND':
      // The access token is valid, but its user was deleted after it was issued.
      ctx.status = 401;
      ctx.body = { code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' };
      return;
    default: {
      const unhandled: never = error.type;
      throw new Error('Unhandled user error', { cause: unhandled });
    }
  }
}

export function createUserRouter(service: UserService, jwtSecret: string): Router<AuthState> {
  const router = new Router<AuthState>();
  const requireAuth = createAuthMiddleware(jwtSecret);

  router.get('/me', requireAuth, async (ctx) => {
    const result = await service.getUserById(ctx.state.auth.userId);

    result.match(
      (user) => {
        ctx.status = 200;
        ctx.body = { user };
      },
      (error) => sendUserError(ctx, error)
    );
  });

  return router;
}
