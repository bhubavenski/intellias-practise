import Router from '@koa/router';
import type { Context } from 'koa';
import { safeTry } from 'neverthrow';
import { parseQuery, type InvalidQuery } from '../../lib/parse-query.ts';
import type { ServiceError } from '../../lib/service-error.ts';
import { createAuthMiddleware, type AuthState } from '../auth/index.ts';
import { bookKeySchema, bookSearchSchema } from './book.schemas.ts';
import type { BookService } from './book.service.ts';

type BookError = InvalidQuery | ServiceError<Pick<BookService, 'searchBooks' | 'getBook'>>;

function sendBookError(ctx: Context, error: BookError) {
  switch (error.type) {
    case 'INVALID_QUERY':
      ctx.status = 400;
      ctx.body = { code: 'INVALID_QUERY', message: 'Invalid query', issues: error.issues };
      return;
    case 'BOOK_NOT_FOUND':
      ctx.status = 404;
      ctx.body = { code: 'BOOK_NOT_FOUND', message: 'Book not found' };
      return;
    default: {
      const unhandled: never = error;
      throw new Error('Unhandled book error', { cause: unhandled });
    }
  }
}

export function createBookRouter(bookService: BookService, jwtSecret: string): Router<AuthState> {
  const router = new Router<AuthState>();
  const requireAuth = createAuthMiddleware(jwtSecret);

  router.get('/books', requireAuth, async (ctx) => {
    const logicResult = await safeTry(async function* () {
      const { limit, ...filters } = yield* parseQuery(ctx.query, bookSearchSchema);
      return await bookService.searchBooks(filters, limit);
    });

    logicResult.match(
      (books) => {
        ctx.status = 200;
        ctx.body = { books };
      },
      (error) => sendBookError(ctx, error)
    );
  });

  router.get('/books/:openLibraryKey', requireAuth, async (ctx) => {
    const key = bookKeySchema.safeParse(ctx.params.openLibraryKey);
    // A key that can't be a book's is answered like a key the catalog doesn't have.
    if (!key.success) return sendBookError(ctx, { type: 'BOOK_NOT_FOUND' });

    const result = await bookService.getBook(key.data);

    result.match(
      (book) => {
        ctx.status = 200;
        ctx.body = { book };
      },
      (error) => sendBookError(ctx, error)
    );
  });

  return router;
}
