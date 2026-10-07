import Router from '@koa/router';
import type { Context } from 'koa';
import { err, ok, safeTry } from 'neverthrow';
import type { z } from 'zod';
import type { DuplicateKey } from '../../lib/repo/index.js';
import { authSchema } from './auth.schema.js';
import type { AuthService } from './auth.service.js';

type INVALID_BODY = { type: 'INVALID_BODY'; issues: z.core.$ZodIssue[] };

/** The errors of /register, which `sendLoginError` answers. */
type LoginError = INVALID_BODY | DuplicateKey<'name'>;

/**
 * Use to validate a request body inside `safeTry`.
 * @returns the parsed body, or `INVALID_BODY` with zod's issues
 */
function parseBody<T extends z.ZodType>(body: unknown, schema: T) {
  const parsed = schema.safeParse(body);
  return parsed.success
    ? ok(parsed.data)
    : err<never, INVALID_BODY>({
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
    case 'DUPLICATE_KEY':
      ctx.status = 409;
      ctx.body = {
        errorMessage:
          error.key === 'name'
            ? 'User with this name already exists'
            : 'User already exists',
      };
      return;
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

  return router;
}
