import { randomUUID } from 'node:crypto';
import { fileTypeFromBuffer } from 'file-type';
import { err, ok, type Result } from 'neverthrow';
import sharp from 'sharp';
import { getCurrentLogger } from '../../lib/middleware/global-logger.ts';
import type { ObjectStorage, StoredObject } from '../../lib/object-storage.ts';
import type { UserNotFound } from '../user/index.ts';
import type { imageRepo } from './image.repo.ts';
import type { Image, StoredImage } from './image.schemas.ts';

export type UnsupportedImageType = { type: 'UNSUPPORTED_IMAGE_TYPE' };

export type InvalidImage = { type: 'INVALID_IMAGE' };

export type ImageNotFound = { type: 'IMAGE_NOT_FOUND' };

export type ImageRepo = Pick<typeof imageRepo, 'create' | 'findById' | 'delete'>;

export type ImageDeps = { imageRepo: ImageRepo; objectStorage: ObjectStorage };

const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

/** The longer side of a stored image, at most. */
const MAX_SIDE = 2048;

export const STORED_TYPE = 'image/webp';

const USER_NOT_FOUND: UserNotFound = { type: 'USER_NOT_FOUND' };

export function createImageService({ imageRepo, objectStorage }: ImageDeps) {
  return {
    /**
     * Stores the file as a WebP, upright and without its metadata. The type is told by the file's
     * first bytes, not by what the client says it is.
     */
    async uploadImage(
      ownerId: number,
      file: Buffer
    ): Promise<Result<Image, UnsupportedImageType | InvalidImage | UserNotFound>> {
      const detected = await fileTypeFromBuffer(file);
      if (detected === undefined || !ACCEPTED_TYPES.has(detected.mime)) {
        return err({ type: 'UNSUPPORTED_IMAGE_TYPE' });
      }

      const processed = await toStoredImage(file);
      if (processed === undefined) return err({ type: 'INVALID_IMAGE' });

      const image: StoredImage = {
        id: randomUUID(),
        ownerId,
        width: processed.width,
        height: processed.height,
        sizeBytes: processed.data.length,
      };
      await objectStorage.put(objectKeyOf(image.id), processed.data, STORED_TYPE);

      const created = await imageRepo.create(image);
      if (created.isErr()) {
        // INVALID_REF on ownerId: the user was deleted after the token was issued.
        await objectStorage.delete(objectKeyOf(image.id));
        return err(USER_NOT_FOUND);
      }

      return ok({ id: image.id, width: image.width, height: image.height });
    },

    /** The image's row, with its owner. */
    async getImage(id: string): Promise<Result<StoredImage, ImageNotFound>> {
      const found = await imageRepo.findById(id);
      const image = found.unwrapOr(undefined);
      return image ? ok(image) : err({ type: 'IMAGE_NOT_FOUND' });
    },

    /**
     * Deletes the row, then the file. An image that a post still shows is kept, and the attempt
     * logged: the caller deletes an image only once no post shows it.
     */
    async deleteImage(id: string): Promise<void> {
      const deleted = await imageRepo.delete(id);
      if (deleted.isErr()) {
        const { logger, logContext } = getCurrentLogger();
        logger.warn('An image that a post shows was not deleted', {
          source: { file: 'image.service.ts' },
          context: { ...logContext, imageId: id },
        });
        return;
      }

      await objectStorage.delete(objectKeyOf(id));
    },

    /** Only an image that has a row: a file whose row went with its owner isn't served. */
    async getImageFile(id: string): Promise<Result<StoredObject, ImageNotFound>> {
      const found = await imageRepo.findById(id);
      if (found.unwrapOr(undefined) === undefined) return err({ type: 'IMAGE_NOT_FOUND' });

      const file = await objectStorage.get(objectKeyOf(id));
      return file ? ok(file) : err({ type: 'IMAGE_NOT_FOUND' });
    },
  };
}

export type ImageService = ReturnType<typeof createImageService>;

export function objectKeyOf(id: string): string {
  return `${id}.webp`;
}

/** `undefined` when sharp can't decode the file, e.g. a JPEG cut short. */
async function toStoredImage(file: Buffer) {
  try {
    const { data, info } = await sharp(file)
      .rotate()
      .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height };
  } catch {
    return undefined;
  }
}
