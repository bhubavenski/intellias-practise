import { CONFIG } from '../../config.ts';
import { createAccessToken } from '../../features/auth/tokens.ts';
import { createImageClient } from '../../features/image-client/index.ts';
import type { Image } from '../../features/image/index.ts';

/**
 * Uploads the demo posts' covers to media-service's `POST /images` as their authors, with an access
 * token that core-service issues, and deletes them through its internal route. A failure is thrown,
 * so that the seed stops.
 */
export function createMediaServiceCoverStore(): CoverStore {
  const imageClient = createImageClient({
    baseUrl: CONFIG.MEDIA_SERVICE_URL,
    timeoutMs: CONFIG.MEDIA_SERVICE_TIMEOUT_MS,
  });

  return {
    async upload(ownerId, file, fileName) {
      const form = new FormData();
      form.append('image', new Blob([new Uint8Array(file)]), fileName);
      const response = await fetch(new URL('/images', CONFIG.MEDIA_SERVICE_URL), {
        method: 'POST',
        headers: { Authorization: `Bearer ${createAccessToken(ownerId, CONFIG.JWT_PRIVATE_KEY)}` },
        body: form,
      });
      if (response.status !== 201) {
        throw new Error(`media-service answered ${response.status} to the upload of "${fileName}"`);
      }

      const answer = (await response.json()) as { image: Image };
      return answer.image;
    },

    async delete(imageId) {
      const deleted = await imageClient.deleteImage(imageId);
      if (deleted.isErr()) throw new Error(`media-service did not delete the image ${imageId}`);
    },
  };
}

/** Where the demo posts' covers are uploaded and deleted. */
export type CoverStore = {
  /** Uploads the file as `ownerId`, and answers the image that was stored. */
  upload(ownerId: number, file: Buffer, fileName: string): Promise<Image>;
  delete(imageId: string): Promise<void>;
};
