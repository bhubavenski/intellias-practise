import type { ObjectStorage } from '@library-community/service-lib';
import type { Kysely } from 'kysely';
import { objectKeyOf } from '../features/image/image.utils.ts';
import type { DB } from './generated/schema.generated.ts';

/**
 * Creates a row in media-service's `image` table for each image in core-service's `image` table,
 * which kept the uploads before media-service took them over. The size comes from the image's file
 * in the bucket that both services use, and `createdAt` is the time of the import. An image whose
 * file is gone is skipped, since there's nothing to serve, and a row that media-service has
 * already is kept.
 *
 * @example
 * await importCoreImages(coreDb, db, objectStorage);
 * // { createdCount: 12, skippedImageIds: [] } the first time
 * // { createdCount: 0, skippedImageIds: [] } when it runs again
 * // { createdCount: 11, skippedImageIds: ['0b7e2f4e-…'] } when one image's file is gone
 */
export async function importCoreImages(
  coreDb: Kysely<CoreDb>,
  mediaDb: Kysely<DB>,
  objectStorage: ObjectStorage
): Promise<ImportSummary> {
  const coreImages = await coreDb
    .selectFrom('image')
    .select(['id', 'ownerId', 'width', 'height'])
    .execute();
  const summary: ImportSummary = { createdCount: 0, skippedImageIds: [] };

  for (const image of coreImages) {
    const file = await objectStorage.get(objectKeyOf(image.id));
    if (file === undefined) {
      summary.skippedImageIds.push(image.id);
      continue;
    }
    // Only the size is needed, which comes with the answer's headers.
    file.body.destroy();

    const inserted = await mediaDb
      .insertInto('image')
      .values({ ...image, sizeBytes: file.size })
      .onConflict((conflict) => conflict.column('id').doNothing())
      .executeTakeFirst();
    summary.createdCount += Number(inserted.numInsertedOrUpdatedRows ?? 0n);
  }

  return summary;
}

/** The columns of core-service's `image` table that media-service's rows take. */
export type CoreDb = {
  image: { id: string; ownerId: number; width: number; height: number };
};

export type ImportSummary = { createdCount: number; skippedImageIds: string[] };
