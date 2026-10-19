import multer from '@koa/multer';
import Router from '@koa/router';
import type { Context } from 'koa';
import multerCore from 'multer';
import { err, ok, safeTry, type Result } from 'neverthrow';
import { getCurrentLogger } from '../../lib/middleware/global-logger.ts';
import type { ServiceError } from '../../lib/service-error.ts';
import { createAuthMiddleware, type AuthState } from '../auth/index.ts';
import { imageIdSchema, MAX_IMAGE_BYTES } from './image.schemas.ts';
import type { ImageService } from './image.service.ts';

type MissingImage = { type: 'MISSING_IMAGE' };

type ImageTooLarge = { type: 'IMAGE_TOO_LARGE' };

type ImageError =
  | MissingImage
  | ImageTooLarge
  | ServiceError<Pick<ImageService, 'uploadImage' | 'getImageFile'>>;

const LOG_SOURCE = { file: 'image.controller.ts' };

/** An image never changes, since an edit uploads a new one. */
const CACHE_FOR_GOOD = 'public, max-age=31536000, immutable';

/** In memory, so that the file can be checked before anything is stored. */
const receiveImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
}).single('image');

function sendImageError(ctx: Context, error: ImageError) {
  switch (error.type) {
    case 'MISSING_IMAGE':
      ctx.status = 400;
      ctx.body = { code: 'MISSING_IMAGE', message: 'Send the image in the image field' };
      return;
    case 'INVALID_IMAGE':
      ctx.status = 400;
      ctx.body = { code: 'INVALID_IMAGE', message: 'The image can not be read' };
      return;
    case 'USER_NOT_FOUND':
      // The access token is valid, but its user was deleted after it was issued.
      ctx.status = 401;
      ctx.body = { code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' };
      return;
    case 'IMAGE_NOT_FOUND':
      ctx.status = 404;
      ctx.body = { code: 'IMAGE_NOT_FOUND', message: 'Image not found' };
      return;
    case 'IMAGE_TOO_LARGE':
      ctx.status = 413;
      ctx.body = { code: 'IMAGE_TOO_LARGE', message: 'The image is over 5 MB' };
      return;
    case 'UNSUPPORTED_IMAGE_TYPE':
      ctx.status = 415;
      ctx.body = { code: 'UNSUPPORTED_IMAGE_TYPE', message: 'Upload a JPEG, PNG or WebP image' };
      return;
    default: {
      const unhandled: never = error;
      throw new Error('Unhandled image error', { cause: unhandled });
    }
  }
}

/**
 * The file in the request's `image` field. The files are kept in memory, so every failure of
 * multer's is one of the request's: too large, in another field, or more than one.
 */
async function readImageFile(ctx: Context): Promise<Result<Buffer, MissingImage | ImageTooLarge>> {
  try {
    await receiveImage(ctx, async () => {});
  } catch (error) {
    const isTooLarge = error instanceof multerCore.MulterError && error.code === 'LIMIT_FILE_SIZE';
    return err(isTooLarge ? { type: 'IMAGE_TOO_LARGE' } : { type: 'MISSING_IMAGE' });
  }

  const file: multer.File | undefined = ctx.request.file;
  return file ? ok(file.buffer) : err({ type: 'MISSING_IMAGE' });
}

export function createImageRouter(imageService: ImageService, jwtSecret: string): Router<AuthState> {
  const router = new Router<AuthState>();
  const requireAuth = createAuthMiddleware(jwtSecret);

  router.post('/images', requireAuth, async (ctx) => {
    const logicResult = await safeTry(async function* () {
      const file = yield* await readImageFile(ctx);
      return await imageService.uploadImage(ctx.state.auth.userId, file);
    });

    logicResult.match(
      (image) => {
        const { logger, logContext } = getCurrentLogger();
        logger.info('Image uploaded', {
          source: LOG_SOURCE,
          context: { ...logContext, imageId: image.id, width: image.width, height: image.height },
        });
        ctx.status = 201;
        ctx.body = { image };
      },
      (error) => sendImageError(ctx, error)
    );
  });

  router.get('/images/:id', async (ctx) => {
    const id = imageIdSchema.safeParse(ctx.params.id);
    // An id that isn't a UUID can't be an image's.
    if (!id.success) return sendImageError(ctx, { type: 'IMAGE_NOT_FOUND' });

    const result = await imageService.getImageFile(id.data);

    result.match(
      (file) => {
        ctx.status = 200;
        ctx.type = file.contentType;
        ctx.length = file.size;
        ctx.set('Cache-Control', CACHE_FOR_GOOD);
        ctx.body = file.body;
      },
      (error) => sendImageError(ctx, error)
    );
  });

  return router;
}
