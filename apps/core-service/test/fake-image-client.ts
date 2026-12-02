import { randomUUID } from 'node:crypto';
import { errAsync, okAsync } from 'neverthrow';
import type { ImageClient } from '../src/features/image-client/index.ts';
import { UNKNOWN_IMAGE } from '../src/features/image/image.errors.ts';
import type { Image, OwnedImage } from '../src/features/image/image.schemas.ts';

/** media-service's images in memory, for the tests that don't run media-service. */
export function createFakeImageClient(): FakeImageClient {
  const images = new Map<string, OwnedImage>();

  return {
    images,

    addUploadedImage(ownerId, width = 800, height = 600) {
      const image = { id: randomUUID(), ownerId, width, height };
      images.set(image.id, image);
      return { id: image.id, width: image.width, height: image.height };
    },

    getOwnImageBy(imageId, ownerId) {
      const image = images.get(imageId);
      return image?.ownerId === ownerId ? okAsync(image) : errAsync(UNKNOWN_IMAGE);
    },

    deleteImage(imageId) {
      images.delete(imageId);
      return okAsync(undefined);
    },
  };
}

export type FakeImageClient = ImageClient & {
  /** The images that media-service keeps, by id. */
  images: Map<string, OwnedImage>;
  /** Keeps an image of `ownerId`, 800 × 600 unless given, and answers it as `POST /images` would. */
  addUploadedImage(ownerId: number, width?: number, height?: number): Image;
};
