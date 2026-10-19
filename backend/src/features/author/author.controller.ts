import Router from '@koa/router';
import type { Context } from 'koa';
import { safeTry } from 'neverthrow';
import { parseQuery, type InvalidQuery } from '../../lib/parse-query.ts';
import { searchQuerySchema } from '../../lib/search-query.ts';
import type { ServiceError } from '../../lib/service-error.ts';
import { createAuthMiddleware, type AuthState } from '../auth/index.ts';
import type { AuthorService } from './author.service.ts';

type AuthorError = InvalidQuery | ServiceError<Pick<AuthorService, 'searchAuthors'>>;

function sendAuthorError(ctx: Context, error: AuthorError) {
  switch (error.type) {
    case 'INVALID_QUERY':
      ctx.status = 400;
      ctx.body = { code: 'INVALID_QUERY', message: 'Invalid query', issues: error.issues };
      return;
    default: {
      const unhandled: never = error.type;
      throw new Error('Unhandled author error', { cause: unhandled });
    }
  }
}

export function createAuthorRouter(authorService: AuthorService, jwtSecret: string): Router<AuthState> {
  const router = new Router<AuthState>();
  const requireAuth = createAuthMiddleware(jwtSecret);

  router.get('/authors', requireAuth, async (ctx) => {
    const logicResult = await safeTry(async function* () {
      const { query, limit } = yield* parseQuery(ctx.query, searchQuerySchema);
      return await authorService.searchAuthors(query, limit);
    });

    logicResult.match(
      (authors) => {
        ctx.status = 200;
        ctx.body = { authors };
      },
      (error) => sendAuthorError(ctx, error)
    );
  });

  return router;
}
