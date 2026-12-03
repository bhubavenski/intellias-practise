import Router from '@koa/router';
import { parseBody, type InvalidBody, type ServiceError } from '@library-community/service-lib';
import type { Context } from 'koa';
import { safeTry } from 'neverthrow';
import { tagNamesSchema } from './tag.schemas.ts';
import type { TagService } from './tag.service.ts';

function sendInternalTagError(ctx: Context, error: InternalTagError) {
  switch (error.type) {
    case 'INVALID_BODY':
      ctx.status = 400;
      ctx.body = { code: 'INVALID_BODY', message: 'Invalid body', issues: error.issues };
      return;
    default: {
      const unhandled: never = error.type;
      throw new Error('Unhandled internal tag error', { cause: unhandled });
    }
  }
}

/**
 * The routes that the other services call, on the services' own network. They take no token: the
 * gateway answers 404 to every path under `/internal/`, so a browser never reaches them.
 */
export function createInternalTagRouter(tagService: TagService): Router {
  const router = new Router({ prefix: '/internal/tags' });

  router.post('/', async (ctx) => {
    const logicResult = await safeTry(async function* () {
      const { names } = yield* parseBody(ctx.request.body, tagNamesSchema);
      return await tagService.findOrCreateTags(names);
    });

    logicResult.match(
      (tags) => {
        ctx.status = 200;
        ctx.body = { tags };
      },
      (error) => sendInternalTagError(ctx, error)
    );
  });

  return router;
}

type InternalTagError = InvalidBody | ServiceError<Pick<TagService, 'findOrCreateTags'>>;
