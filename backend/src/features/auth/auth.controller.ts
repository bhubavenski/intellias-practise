import Router from '@koa/router';
import type { Context } from 'koa';
import { err, ok, safeTry } from 'neverthrow';
import type { z } from 'zod';
import type { DuplicateKey } from '../../lib/repo/index.js';
import type { UserNotFound } from '../user/index.js';
import { authSchema } from './auth.schema.js';
import type { AuthService, WrongPassword } from './auth.service.js';

type InvalidBody = { type: 'INVALID_BODY'; issues: z.core.$ZodIssue[] };

/** The errors of /register and /signin, which `sendLoginError` answers. */
type LoginError =
  | InvalidBody
  | UserNotFound
  | WrongPassword
  | DuplicateKey<'name'>;

/**
 * Use to validate a request body inside `safeTry`.
 * @returns the parsed body, or `INVALID_BODY` with zod's issues
 */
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

export function createAuthRouter(service: AuthService) {
  const router = new Router();

  router.post('/register', async (ctx) => {
    const logicResult = await safeTry(async function* () {
      const body = yield* parseBody(ctx.request.body, authSchema);
      return await service.register(body);
    });

    logicResult.match(
      (user) => {
        ctx.status = 201;
        ctx.body = {
          user: { id: user.id, name: user.name },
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
      (success) => {
        ctx.status = 200;
        ctx.body = success;
      },
      (error) => sendLoginError(ctx, error)
    );
  });

  return router;
}
