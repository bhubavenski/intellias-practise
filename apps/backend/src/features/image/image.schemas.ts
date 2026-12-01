import { z } from 'zod';

export const imageIdSchema = z.uuid();

/** An image from a left join, whose columns are null when there's no image. */
export function imageFromJoin(
  id: string | null,
  width: number | null,
  height: number | null
): Image | null {
  if (id === null || width === null || height === null) return null;
  return { id, width, height };
}

/** The most an upload may weigh, before it's processed. */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export type Image = { id: string; width: number; height: number };

/** An image with the id of the user who uploaded it. */
export type OwnedImage = Image & { ownerId: number };

/** An image's row, with what only the backend needs. */
export type StoredImage = OwnedImage & { sizeBytes: number };
