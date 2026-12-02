import Router from '@koa/router';
import {
  createAuthMiddleware,
  parseBody,
  parseQuery,
  type AuthState,
  type InvalidBody,
  type InvalidQuery,
  type ServiceError,
} from '@library-community/service-lib';
import type { Context } from 'koa';
import { safeTry } from 'neverthrow';
import { BOOK_NOT_FOUND } from './book.errors.ts';
import {
  bookFiltersQuerySchema,
  bookKeySchema,
  bookListQuerySchema,
  bookReviewDraftSchema,
  recommendationsQuerySchema,
  reviewPageQuerySchema,
} from './book.schemas.ts';
import type { BookService } from './book.service.ts';

function sendBookError(ctx: Context, error: BookError) {
  switch (error.type) {
    case 'INVALID_QUERY':
      ctx.status = 400;
      ctx.body = { code: 'INVALID_QUERY', message: 'Invalid query', issues: error.issues };
      return;
    case 'INVALID_BODY':
      ctx.status = 400;
      ctx.body = { code: 'INVALID_BODY', message: 'Invalid body', issues: error.issues };
      return;
    case 'USER_NOT_FOUND':
      // The access token is valid, but its user was deleted after it was issued.
      ctx.status = 401;
      ctx.body = { code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' };
      return;
    case 'BOOK_NOT_FOUND':
      ctx.status = 404;
      ctx.body = { code: 'BOOK_NOT_FOUND', message: 'Book not found' };
      return;
    case 'CORE_SERVICE_UNAVAILABLE':
      ctx.status = 503;
      ctx.body = { code: 'CORE_SERVICE_UNAVAILABLE', message: 'core-service does not answer' };
      return;
    default: {
      const unhandled: never = error;
      throw new Error('Unhandled book error', { cause: unhandled });
    }
  }
}

export function createBookRouter(bookService: BookService, jwtPublicKey: string): Router<AuthState> {
  const router = new Router<AuthState>();
  const requireAuth = createAuthMiddleware(jwtPublicKey);

  router.get('/books', requireAuth, async (ctx) => {
    const logicResult = await safeTry(async function* () {
      const { filters, sort, limit, offset } = yield* parseQuery(ctx.query, bookListQuerySchema);
      return await bookService.getBooksBy(filters, sort, limit, offset);
    });

    logicResult.match(
      (list) => {
        ctx.status = 200;
        ctx.body = list;
      },
      (error) => sendBookError(ctx, error)
    );
  });

  // Before /books/:openLibraryKey, which would answer 404 for these paths.
  router.get('/books/counts', requireAuth, async (ctx) => {
    const logicResult = await safeTry(async function* () {
      const filters = yield* parseQuery(ctx.query, bookFiltersQuerySchema);
      return await bookService.countBooks(filters);
    });

    logicResult.match(
      (counts) => {
        ctx.status = 200;
        ctx.body = counts;
      },
      (error) => sendBookError(ctx, error)
    );
  });

  router.get('/books/recommendations', requireAuth, async (ctx) => {
    const logicResult = await safeTry(async function* () {
      const { limit } = yield* parseQuery(ctx.query, recommendationsQuerySchema);
      return await bookService.recommendBooks(ctx.state.auth.userId, limit);
    });

    logicResult.match(
      (recommendations) => {
        ctx.status = 200;
        ctx.body = { recommendations };
      },
      (error) => sendBookError(ctx, error)
    );
  });

  router.get('/books/:openLibraryKey', requireAuth, async (ctx) => {
    const key = bookKeySchema.safeParse(ctx.params.openLibraryKey);
    // A key that can't be a book's is answered like a key the catalog doesn't have.
    if (!key.success) return sendBookError(ctx, BOOK_NOT_FOUND);

    const result = await bookService.getBookBy(key.data, ctx.state.auth.userId);

    result.match(
      (book) => {
        ctx.status = 200;
        ctx.body = { book };
      },
      (error) => sendBookError(ctx, error)
    );
  });

  router.get('/books/:openLibraryKey/reviews', requireAuth, async (ctx) => {
    const key = bookKeySchema.safeParse(ctx.params.openLibraryKey);
    if (!key.success) return sendBookError(ctx, BOOK_NOT_FOUND);

    const logicResult = await safeTry(async function* () {
      const { before, limit } = yield* parseQuery(ctx.query, reviewPageQuerySchema);
      return await bookService.getReviewsBy(key.data, before, limit);
    });

    logicResult.match(
      (page) => {
        ctx.status = 200;
        ctx.body = page;
      },
      (error) => sendBookError(ctx, error)
    );
  });

  router.put('/books/:openLibraryKey/review', requireAuth, async (ctx) => {
    const key = bookKeySchema.safeParse(ctx.params.openLibraryKey);
    if (!key.success) return sendBookError(ctx, BOOK_NOT_FOUND);

    const logicResult = await safeTry(async function* () {
      const draft = yield* parseBody(ctx.request.body, bookReviewDraftSchema);
      return await bookService.saveReview(key.data, ctx.state.auth.userId, draft);
    });

    logicResult.match(
      (review) => {
        ctx.status = 200;
        ctx.body = { review };
      },
      (error) => sendBookError(ctx, error)
    );
  });

  router.delete('/books/:openLibraryKey/review', requireAuth, async (ctx) => {
    const key = bookKeySchema.safeParse(ctx.params.openLibraryKey);
    if (!key.success) return sendBookError(ctx, BOOK_NOT_FOUND);

    const result = await bookService.deleteReview(key.data, ctx.state.auth.userId);

    result.match(
      () => {
        ctx.status = 204;
      },
      (error) => sendBookError(ctx, error)
    );
  });

  return router;
}

type BookError =
  | InvalidQuery
  | InvalidBody
  | ServiceError<
      Pick<
        BookService,
        | 'getBooksBy'
        | 'countBooks'
        | 'recommendBooks'
        | 'getBookBy'
        | 'getReviewsBy'
        | 'saveReview'
        | 'deleteReview'
      >
    >;
