import type { ObjectStorage, StoredObject } from '@library-community/service-lib';
import { fileTypeFromBuffer } from 'file-type';
import { err, ok, type Result } from 'neverthrow';
import { randomUUID } from 'node:crypto';
import {
  IMAGE_NOT_FOUND,
  INVALID_IMAGE,
  UNKNOWN_IMAGE,
  UNSUPPORTED_IMAGE_TYPE,
  type ImageNotFound,
  type InvalidImage,
  type UnknownImage,
  type UnsupportedImageType,
} from './image.errors.ts';
import type { createImageRepo } from './image.repo.ts';
import type { Image, OwnedImage, StoredImage } from './image.schemas.ts';
import { isAcceptedType, objectKeyOf, STORED_TYPE, toStoredImage } from './image.utils.ts';

export function createImageService(deps: ImageDeps) {
  return {
    /**
     * Stores the file as a WebP, upright and without its metadata. The type is told by the file's
     * first bytes, not by what the client says it is. When the row can't be saved, the stored file
     * is deleted before the error is thrown.
     */
    async uploadImage(
      ownerId: number,
      file: Buffer
    ): Promise<Result<Image, UnsupportedImageType | InvalidImage>> {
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
      await deps.objectStorage.put(objectKeyOf(image.id), processed.data, STORED_TYPE);

      try {
        await deps.imageRepo.create(image);
      } catch (error) {
        await deps.objectStorage.delete(objectKeyOf(image.id));
        throw error;
      }

      return ok({ id: image.id, width: image.width, height: image.height });
    },

    /** UNKNOWN_IMAGE also for another user's image, so that its owner isn't revealed. */
    async getOwnImageBy(
      imageId: string,
      ownerId: number
    ): Promise<Result<OwnedImage, UnknownImage>> {
      const found = await deps.imageRepo.findById(imageId);
      const image = found.unwrapOr(undefined);
      if (image?.ownerId !== ownerId) return err(UNKNOWN_IMAGE);

      return ok({ id: image.id, ownerId: image.ownerId, width: image.width, height: image.height });
    },

    /**
     * Deletes the row, then the file. An image that doesn't exist is already deleted, so nothing
     * fails. Whether the image is still shown is for the service that shows it to check first.
     */
    async deleteImage(imageId: string): Promise<void> {
      await deps.imageRepo.delete(imageId);
      await deps.objectStorage.delete(objectKeyOf(imageId));
    },

    /**
     * Deletes the files of the owner's images, then their rows. An owner without images, e.g. when
     * the same deletion comes again, changes nothing. When a file's deletion fails, the rows stay,
     * so that a retry finds the files again.
     */
    async deleteImagesOf(ownerId: number): Promise<void> {
      const imageIds = (await deps.imageRepo.findIdsByOwner(ownerId)).unwrapOr([]);
      for (const imageId of imageIds) await deps.objectStorage.delete(objectKeyOf(imageId));
      await deps.imageRepo.deleteByOwner(ownerId);
    },

    /** Only an image that has a row: a file whose row is gone isn't served. */
    async getImageFileBy(imageId: string): Promise<Result<StoredObject, ImageNotFound>> {
      const found = await deps.imageRepo.findById(imageId);
      if (found.unwrapOr(undefined) === undefined) return err(IMAGE_NOT_FOUND);

      const file = await deps.objectStorage.get(objectKeyOf(imageId));
      return file ? ok(file) : err(IMAGE_NOT_FOUND);
    },
  };
}

export type ImageRepo = Pick<
  ReturnType<typeof createImageRepo>,
  'create' | 'findById' | 'delete' | 'findIdsByOwner' | 'deleteByOwner'
>;

export type ImageDeps = { imageRepo: ImageRepo; objectStorage: ObjectStorage };

export type ImageService = ReturnType<typeof createImageService>;
