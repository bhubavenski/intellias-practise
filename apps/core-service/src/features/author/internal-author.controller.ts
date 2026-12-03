import Router from '@koa/router';
import { parseBody, type InvalidBody, type ServiceError } from '@library-community/service-lib';
import type { Context } from 'koa';
import { safeTry } from 'neverthrow';
import { copiedAuthorsSchema } from './author.schemas.ts';
import type { AuthorService } from './author.service.ts';

function sendInternalAuthorError(ctx: Context, error: InternalAuthorError) {
  switch (error.type) {
    case 'INVALID_BODY':
      ctx.status = 400;
      ctx.body = { code: 'INVALID_BODY', message: 'Invalid body', issues: error.issues };
      return;
    default: {
      const unhandled: never = error.type;
      throw new Error('Unhandled internal author error', { cause: unhandled });
    }
  }
}

/**
 * The routes that the other services call, on the services' own network. They take no token: the
 * gateway answers 404 to every path under `/internal/`, so a browser never reaches them.
 */
export function createInternalAuthorRouter(authorService: AuthorService): Router {
  const router = new Router({ prefix: '/internal/authors' });

  router.put('/', async (ctx) => {
    const logicResult = await safeTry(async function* () {
      const { authors } = yield* parseBody(ctx.request.body, copiedAuthorsSchema);
      return await authorService.saveAuthorCopies(authors);
    });

    logicResult.match(
      () => {
        ctx.status = 204;
      },
      (error) => sendInternalAuthorError(ctx, error)
    );
  });

  return router;
}

type InternalAuthorError = InvalidBody | ServiceError<Pick<AuthorService, 'saveAuthorCopies'>>;
