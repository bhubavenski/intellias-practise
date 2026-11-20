import type { ResultAsync } from 'neverthrow';
import { send, toResult } from '~/api/client';
import type { CallError } from '~/api/errors';
import { uploadImage, type Image, type UploadImageError } from '~/api/generated';
import { CONFIG } from '~/config';

export function uploadImageFile(file: File): ResultAsync<Image, UploadImageError | CallError> {
  return send(uploadImage({ body: { image: file } }))
    .andThen(toResult)
    .map(({ image }) => image);
}

/** The API serves an image without a token, so an `<img>` loads it from here. */
export function imageUrl(imageId: string): string {
  return `${CONFIG.VITE_API_URL}/images/${imageId}`;
}
