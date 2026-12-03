import Router from '@koa/router';
import {
  parseQuery,
  type InvalidQuery,
  type ServiceError,
} from '@library-community/service-lib';
import type { Context } from 'koa';
import { err, safeTry } from 'neverthrow';
import { UNKNOWN_IMAGE } from './image.errors.ts';
import { imageIdSchema, ownerQuerySchema } from './image.schemas.ts';
import type { ImageService } from './image.service.ts';

function sendInternalImageError(ctx: Context, error: InternalImageError) {
  switch (error.type) {
    case 'INVALID_QUERY':
      ctx.status = 400;
      ctx.body = { code: 'INVALID_QUERY', message: 'Invalid query', issues: error.issues };
      return;
    case 'UNKNOWN_IMAGE':
      ctx.status = 404;
      ctx.body = { code: 'UNKNOWN_IMAGE', message: 'The user has no such image' };
      return;
    default: {
      const unhandled: never = error;
      throw new Error('Unhandled internal image error', { cause: unhandled });
    }
  }
}

/**
 * The routes that the other services call, on the services' own network. They take no token: the
 * gateway answers 404 to every path under `/internal/`, so a browser never reaches them.
 */
export function createInternalImageRouter(imageService: ImageService): Router {
  const router = new Router({ prefix: '/internal/images' });

  router.get('/:imageId', async (ctx) => {
    const logicResult = await safeTry(async function* () {
      const query = yield* parseQuery(ctx.query, ownerQuerySchema);
      const imageId = imageIdSchema.safeParse(ctx.params.imageId);
      // An id that isn't a UUID can't be an image's.
      if (!imageId.success) return err(UNKNOWN_IMAGE);
      return await imageService.getOwnImageBy(imageId.data, query.ownerId);
    });

    logicResult.match(
      (image) => {
        ctx.status = 200;
        ctx.body = { image };
      },
      (error) => sendInternalImageError(ctx, error)
    );
  });

  router.delete('/:imageId', async (ctx) => {
    const imageId = imageIdSchema.safeParse(ctx.params.imageId);
    // An id that isn't a UUID has no image to delete.
    if (imageId.success) await imageService.deleteImage(imageId.data);
    ctx.status = 204;
  });

  return router;
}

type InternalImageError = InvalidQuery | ServiceError<Pick<ImageService, 'getOwnImageBy'>>;
