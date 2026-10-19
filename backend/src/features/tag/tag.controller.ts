import Router from '@koa/router';
import type { Context } from 'koa';
import { safeTry } from 'neverthrow';
import { parseQuery, type InvalidQuery } from '../../lib/parse-query.ts';
import { searchQuerySchema } from '../../lib/search-query.ts';
import type { ServiceError } from '../../lib/service-error.ts';
import { createAuthMiddleware, type AuthState } from '../auth/index.ts';
import type { TagService } from './tag.service.ts';

type TagError = InvalidQuery | ServiceError<Pick<TagService, 'searchTags'>>;

function sendTagError(ctx: Context, error: TagError) {
  switch (error.type) {
    case 'INVALID_QUERY':
      ctx.status = 400;
      ctx.body = { code: 'INVALID_QUERY', message: 'Invalid query', issues: error.issues };
      return;
    default: {
      const unhandled: never = error.type;
      throw new Error('Unhandled tag error', { cause: unhandled });
    }
  }
}

export function createTagRouter(tagService: TagService, jwtSecret: string): Router<AuthState> {
  const router = new Router<AuthState>();
  const requireAuth = createAuthMiddleware(jwtSecret);

  router.get('/tags', requireAuth, async (ctx) => {
    const logicResult = await safeTry(async function* () {
      const { query, limit } = yield* parseQuery(ctx.query, searchQuerySchema);
      return await tagService.searchTags(query, limit);
    });

    logicResult.match(
      (tags) => {
        ctx.status = 200;
        ctx.body = { tags };
      },
      (error) => sendTagError(ctx, error)
    );
  });

  return router;
}
