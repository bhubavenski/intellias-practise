import Router from '@koa/router';
import { parseBody, type InvalidBody, type ServiceError } from '@library-community/service-lib';
import type { Context } from 'koa';
import { safeTry } from 'neverthrow';
import { copiedBooksSchema } from './book.schemas.ts';
import type { BookService } from './book.service.ts';

function sendInternalBookError(ctx: Context, error: InternalBookError) {
  switch (error.type) {
    case 'INVALID_BODY':
      ctx.status = 400;
      ctx.body = { code: 'INVALID_BODY', message: 'Invalid body', issues: error.issues };
      return;
    default: {
      const unhandled: never = error.type;
      throw new Error('Unhandled internal book error', { cause: unhandled });
    }
  }
}

/**
 * The routes that the other services call, on the services' own network. They take no token: the
 * gateway answers 404 to every path under `/internal/`, so a browser never reaches them.
 */
export function createInternalBookRouter(bookService: BookService): Router {
  const router = new Router({ prefix: '/internal/books' });

  router.put('/', async (ctx) => {
    const logicResult = await safeTry(async function* () {
      const { books } = yield* parseBody(ctx.request.body, copiedBooksSchema);
      return await bookService.saveBookCopies(books);
    });

    logicResult.match(
      () => {
        ctx.status = 204;
      },
      (error) => sendInternalBookError(ctx, error)
    );
  });

  return router;
}

type InternalBookError = InvalidBody | ServiceError<Pick<BookService, 'saveBookCopies'>>;
