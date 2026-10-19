/** The images that `POST /images` takes. */
export const COVER_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const MAX_COVER_BYTES = 5 * 1024 * 1024;

export const COVER_TYPE_ERROR = 'Choose a JPEG, PNG or WebP image.';
export const COVER_SIZE_ERROR = 'Choose an image of up to 5 MB.';

/**
 * Why `file` can't be a cover, or nothing when it can. The API tells the type by the file's
 * content, so a file that only says it's an image still fails when the post is published.
 */
export function coverFileError(file: File): string | undefined {
  if (!COVER_TYPES.includes(file.type)) return COVER_TYPE_ERROR;
  if (file.size > MAX_COVER_BYTES) return COVER_SIZE_ERROR;
  return undefined;
}
