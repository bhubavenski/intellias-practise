import type { Kysely } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers } from '../../lib/repo/index.ts';
import type { StoredImage } from './image.schemas.ts';

export function createImageRepo(db: Kysely<DB>) {
  const { errors, run, write } = createRepoHelpers('image');

  return {
    create(image: StoredImage) {
      return write(async () => {
        await db.insertInto('image').values(image).execute();
      });
    },

    findById(id: string) {
      return run<StoredImage | undefined>(() =>
        db
          .selectFrom('image')
          .select(['id', 'ownerId', 'width', 'height', 'sizeBytes'])
          .where('id', '=', id)
          .executeTakeFirst()
      );
    },

    /** `IN_USE` while a post or a user shows the image. */
    delete(id: string) {
      return run(
        async () => {
          await db.deleteFrom('image').where('id', '=', id).execute();
        },
        { handlers: { FOREIGN_KEY_VIOLATION: (e) => errors.toInUse(e.error) } }
      );
    },
  };
}
