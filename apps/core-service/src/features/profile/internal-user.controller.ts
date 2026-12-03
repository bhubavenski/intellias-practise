import Router from '@koa/router';
import { parseQuery, type InvalidQuery, type ServiceError } from '@library-community/service-lib';
import type { Context } from 'koa';
import { safeTry } from 'neverthrow';
import { userLookupQuerySchema } from './profile.schemas.ts';
import type { ProfileService } from './profile.service.ts';

function sendInternalUserError(ctx: Context, error: InternalUserError) {
  switch (error.type) {
    case 'INVALID_QUERY':
      ctx.status = 400;
      ctx.body = { code: 'INVALID_QUERY', message: 'Invalid query', issues: error.issues };
      return;
    default: {
      const unhandled: never = error.type;
      throw new Error('Unhandled internal user error', { cause: unhandled });
    }
  }
}

/**
 * The routes that the other services call, on the services' own network. They take no token: the
 * gateway answers 404 to every path under `/internal/`, so a browser never reaches them.
 */
export function createInternalUserRouter(profileService: ProfileService): Router {
  const router = new Router({ prefix: '/internal/users' });

  router.get('/', async (ctx) => {
    const logicResult = await safeTry(async function* () {
      const lookup = yield* parseQuery(ctx.query, userLookupQuerySchema);
      return await profileService.getUsersWithInterestsBy(lookup);
    });

    logicResult.match(
      (users) => {
        ctx.status = 200;
        ctx.body = { users };
      },
      (error) => sendInternalUserError(ctx, error)
    );
  });

  return router;
}

type InternalUserError =
  | InvalidQuery
  | ServiceError<Pick<ProfileService, 'getUsersWithInterestsBy'>>;
