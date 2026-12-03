import { z } from 'zod';

export const imageIdSchema = z.uuid();

/** The query of GET /internal/images/:imageId: the user who should own the image. */
export const ownerQuerySchema = z.object({ ownerId: z.coerce.number().int().positive() });

/** The most an upload may weigh, before it's processed. */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export type Image = { id: string; width: number; height: number };

/** An image with the user who uploaded it, as the other services get it. */
export type OwnedImage = Image & { ownerId: number };

/** An image's row. */
export type StoredImage = OwnedImage & { sizeBytes: number };
