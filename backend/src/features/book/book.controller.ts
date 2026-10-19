import Router from '@koa/router';
import type { Context } from 'koa';
import { safeTry } from 'neverthrow';
import { parseQuery, type InvalidQuery } from '../../lib/parse-query.ts';
import { searchQuerySchema } from '../../lib/search-query.ts';
import type { ServiceError } from '../../lib/service-error.ts';
import { createAuthMiddleware, type AuthState } from '../auth/index.ts';
import type { BookService } from './book.service.ts';

type BookError = InvalidQuery | ServiceError<Pick<BookService, 'searchBooks'>>;

function sendBookError(ctx: Context, error: BookError) {
  switch (error.type) {
    case 'INVALID_QUERY':
      ctx.status = 400;
      ctx.body = { code: 'INVALID_QUERY', message: 'Invalid query', issues: error.issues };
      return;
    default: {
      const unhandled: never = error.type;
      throw new Error('Unhandled book error', { cause: unhandled });
    }
  }
}

export function createBookRouter(bookService: BookService, jwtSecret: string): Router<AuthState> {
  const router = new Router<AuthState>();
  const requireAuth = createAuthMiddleware(jwtSecret);

  router.get('/books', requireAuth, async (ctx) => {
    const logicResult = await safeTry(async function* () {
      const { query, limit } = yield* parseQuery(ctx.query, searchQuerySchema);
      return await bookService.searchBooks(query, limit);
    });

    logicResult.match(
      (books) => {
        ctx.status = 200;
        ctx.body = { books };
      },
      (error) => sendBookError(ctx, error)
    );
  });

  return router;
}
