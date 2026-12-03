import { getCurrentLogger } from '@library-community/service-lib';
import type { Result } from 'neverthrow';
import type { ImageClient, ImageServiceUnavailable } from '../image-client/index.ts';
import type { UnknownImage } from './image.errors.ts';
import type { createImageRepo } from './image.repo.ts';
import type { OwnedImage } from './image.schemas.ts';

export function createImageService(deps: ImageDeps) {
  return {
    /** Forwards to imageClient.getOwnImageBy. */
    async getOwnImageBy(
      imageId: string,
      ownerId: number
    ): Promise<Result<OwnedImage, UnknownImage | ImageServiceUnavailable>> {
      return deps.imageClient.getOwnImageBy(imageId, ownerId);
    },

    /**
     * Deletes core-service's copy of the image, then the image in media-service. An image that is
     * still shown, e.g. as a post's cover or a user's avatar, is kept, and the attempt logged. An
     * image that media-service can't delete now stays in it.
     */
    async deleteImage(imageId: string): Promise<void> {
      const deleted = await deps.imageRepo.delete(imageId);
      if (deleted.isErr()) {
        const { logger, logContext } = getCurrentLogger();
        logger.warn('An image that is still shown was not deleted', {
          source: { file: 'image.service.ts' },
          context: { ...logContext, imageId },
        });
        return;
      }

      // The client logs the failure.
      await deps.imageClient.deleteImage(imageId);
    },
  };
}

export type ImageDeps = {
  imageRepo: Pick<ReturnType<typeof createImageRepo>, 'delete'>;
  imageClient: Pick<ImageClient, 'getOwnImageBy' | 'deleteImage'>;
};

export type ImageService = ReturnType<typeof createImageService>;
