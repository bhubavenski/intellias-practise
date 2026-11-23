import Router from '@koa/router';
import type { Context } from 'koa';
import { safeTry } from 'neverthrow';
import { parseQuery, type InvalidQuery } from '../../lib/parse-query.ts';
import { searchQuerySchema } from '../../lib/search-query.ts';
import type { ServiceError } from '../../lib/service-error.ts';
import { createAuthMiddleware, type AuthState } from '../auth/index.ts';
import { AUTHOR_NOT_FOUND } from './author.errors.ts';
import { authorKeySchema } from './author.schemas.ts';
import type { AuthorService } from './author.service.ts';

function sendAuthorError(ctx: Context, error: AuthorError) {
  switch (error.type) {
    case 'INVALID_QUERY':
      ctx.status = 400;
      ctx.body = { code: 'INVALID_QUERY', message: 'Invalid query', issues: error.issues };
      return;
    case 'AUTHOR_NOT_FOUND':
      ctx.status = 404;
      ctx.body = { code: 'AUTHOR_NOT_FOUND', message: 'Author not found' };
      return;
    default: {
      const unhandled: never = error;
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
      return await authorService.getAuthorsBy(query, limit);
    });

    logicResult.match(
      (authors) => {
        ctx.status = 200;
        ctx.body = { authors };
      },
      (error) => sendAuthorError(ctx, error)
    );
  });

  router.get('/authors/:openLibraryKey', requireAuth, async (ctx) => {
    const key = authorKeySchema.safeParse(ctx.params.openLibraryKey);
    // A key of another shape is answered like a key that no author has.
    if (!key.success) return sendAuthorError(ctx, AUTHOR_NOT_FOUND);

    const result = await authorService.getAuthorBy(key.data);

    result.match(
      (author) => {
        ctx.status = 200;
        ctx.body = { author };
      },
      (error) => sendAuthorError(ctx, error)
    );
  });

  return router;
}

type AuthorError =
  | InvalidQuery
  | ServiceError<Pick<AuthorService, 'getAuthorsBy' | 'getAuthorBy'>>;
