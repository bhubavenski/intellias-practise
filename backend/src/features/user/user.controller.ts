import Router from '@koa/router';
import type { Context } from 'koa';
import { safeTry } from 'neverthrow';
import { parseBody, type InvalidBody } from '../../lib/parse-body.ts';
import type { ServiceError } from '../../lib/service-error.ts';
import {
  clearRefreshTokenCookie,
  createAuthMiddleware,
  type AuthState,
} from '../auth/index.ts';
import { emailSettingSchema, passwordConfirmationSchema } from './user.schemas.ts';
import type { UserService } from './user.service.ts';

type UserError =
  | InvalidBody
  | ServiceError<Pick<UserService, 'getAccount' | 'updateEmail' | 'deleteAccount'>>;

function sendUserError(ctx: Context, error: UserError) {
  switch (error.type) {
    case 'INVALID_BODY':
      ctx.status = 400;
      ctx.body = { code: 'INVALID_BODY', message: 'Invalid body', issues: error.issues };
      return;
    case 'USER_NOT_FOUND':
      // The access token is valid, but its user was deleted after it was issued.
      ctx.status = 401;
      ctx.body = { code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' };
      return;
    case 'WRONG_PASSWORD':
      ctx.status = 403;
      ctx.body = { code: 'WRONG_PASSWORD', message: 'Password is incorrect' };
      return;
    case 'EMAIL_TAKEN':
      ctx.status = 409;
      ctx.body = { code: 'EMAIL_TAKEN', message: 'User with this email already exists' };
      return;
    default: {
      const unhandled: never = error;
      throw new Error('Unhandled user error', { cause: unhandled });
    }
  }
}

export function createUserRouter(userService: UserService, jwtSecret: string): Router<AuthState> {
  const router = new Router<AuthState>();
  const requireAuth = createAuthMiddleware(jwtSecret);

  router.get('/me', requireAuth, async (ctx) => {
    const result = await userService.getAccount(ctx.state.auth.userId);

    result.match(
      (account) => {
        ctx.status = 200;
        ctx.body = { user: account };
      },
      (error) => sendUserError(ctx, error)
    );
  });

  router.put('/me/email', requireAuth, async (ctx) => {
    const logicResult = await safeTry(async function* () {
      const setting = yield* parseBody(ctx.request.body, emailSettingSchema);
      return await userService.updateEmail(ctx.state.auth.userId, setting);
    });

    logicResult.match(
      (setting) => {
        ctx.status = 200;
        ctx.body = setting;
      },
      (error) => sendUserError(ctx, error)
    );
  });

  router.delete('/me', requireAuth, async (ctx) => {
    const logicResult = await safeTry(async function* () {
      const { password } = yield* parseBody(ctx.request.body, passwordConfirmationSchema);
      return await userService.deleteAccount(ctx.state.auth.userId, password);
    });

    logicResult.match(
      () => {
        clearRefreshTokenCookie(ctx);
        ctx.status = 204;
      },
      (error) => sendUserError(ctx, error)
    );
  });

  return router;
}
