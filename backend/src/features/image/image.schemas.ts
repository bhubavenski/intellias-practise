import { z } from 'zod';

export type Image = { id: string; width: number; height: number };

/** An image's row, with what only the backend needs. */
export type StoredImage = Image & { ownerId: number; sizeBytes: number };

export const imageIdSchema = z.uuid();

/** The most an upload may weigh, before it's processed. */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
