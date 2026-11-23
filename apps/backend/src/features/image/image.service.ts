import { randomUUID } from 'node:crypto';
import { fileTypeFromBuffer } from 'file-type';
import { err, ok, type Result } from 'neverthrow';
import { getCurrentLogger } from '../../lib/middleware/global-logger.ts';
import type { ObjectStorage, StoredObject } from '../../lib/object-storage.ts';
import {
  IMAGE_NOT_FOUND,
  INVALID_IMAGE,
  OWNER_NOT_FOUND,
  UNKNOWN_IMAGE,
  UNSUPPORTED_IMAGE_TYPE,
  type ImageNotFound,
  type InvalidImage,
  type OwnerNotFound,
  type UnknownImage,
  type UnsupportedImageType,
} from './image.errors.ts';
import type { createImageRepo } from './image.repo.ts';
import type { Image, StoredImage } from './image.schemas.ts';
import { isAcceptedType, objectKeyOf, STORED_TYPE, toStoredImage } from './image.utils.ts';

export function createImageService({ imageRepo, objectStorage }: ImageDeps) {
  return {
    /**
     * Stores the file as a WebP, upright and without its metadata. The type is told by the file's
     * first bytes, not by what the client says it is.
     */
    async uploadImage(
      ownerId: number,
      file: Buffer
    ): Promise<Result<Image, UnsupportedImageType | InvalidImage | OwnerNotFound>> {
      const detected = await fileTypeFromBuffer(file);
      if (detected === undefined || !isAcceptedType(detected.mime)) {
        return err(UNSUPPORTED_IMAGE_TYPE);
      }

      const processed = await toStoredImage(file);
      if (processed === undefined) return err(INVALID_IMAGE);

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
        await objectStorage.delete(objectKeyOf(image.id));
        return err(OWNER_NOT_FOUND);
      }

      return ok({ id: image.id, width: image.width, height: image.height });
    },

    /** UNKNOWN_IMAGE also for another user's image, so that its owner isn't revealed. */
    async getOwnImageBy(id: string, ownerId: number): Promise<Result<Image, UnknownImage>> {
      const found = await imageRepo.findById(id);
      const image = found.unwrapOr(undefined);
      if (image?.ownerId !== ownerId) return err(UNKNOWN_IMAGE);

      return ok({ id: image.id, width: image.width, height: image.height });
    },

    /**
     * Deletes the row, then the file. An image that is still shown, e.g. as a post's cover or a
     * user's avatar, is kept, and the attempt logged.
     */
    async deleteImage(id: string): Promise<void> {
      const deleted = await imageRepo.delete(id);
      if (deleted.isErr()) {
        const { logger, logContext } = getCurrentLogger();
        logger.warn('An image that is still shown was not deleted', {
          source: { file: 'image.service.ts' },
          context: { ...logContext, imageId: id },
        });
        return;
      }

      await objectStorage.delete(objectKeyOf(id));
    },

    /** Only an image that has a row: a file whose row went with its owner isn't served. */
    async getImageFileBy(id: string): Promise<Result<StoredObject, ImageNotFound>> {
      const found = await imageRepo.findById(id);
      if (found.unwrapOr(undefined) === undefined) return err(IMAGE_NOT_FOUND);

      const file = await objectStorage.get(objectKeyOf(id));
      return file ? ok(file) : err(IMAGE_NOT_FOUND);
    },
  };
}

export type ImageRepo = Pick<ReturnType<typeof createImageRepo>, 'create' | 'findById' | 'delete'>;

export type ImageDeps = { imageRepo: ImageRepo; objectStorage: ObjectStorage };

export type ImageService = ReturnType<typeof createImageService>;
