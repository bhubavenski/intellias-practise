import type { Kysely } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers } from '../../lib/repo/index.ts';
import type { StoredImage } from './image.schemas.ts';

export function createImageRepo(db: Kysely<DB>) {
  const { run } = createRepoHelpers('image');

  return {
    create(image: StoredImage) {
      return run(
        async () => {
          await db.insertInto('image').values(image).execute();
        },
        { errorHandlers: {} }
      );
    },

    findById(imageId: string) {
      return run(
        () =>
          db
            .selectFrom('image')
            .select(['id', 'ownerId', 'width', 'height', 'sizeBytes'])
            .where('id', '=', imageId)
            .executeTakeFirst(),
        { errorHandlers: {} }
      );
    },

    delete(imageId: string) {
      return run(
        async () => {
          await db.deleteFrom('image').where('id', '=', imageId).execute();
        },
        { errorHandlers: {} }
      );
    },
  };
}
