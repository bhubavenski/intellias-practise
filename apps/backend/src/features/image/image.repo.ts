import type { Kysely } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers, type DbErrorHandlers } from '../../lib/repo/index.ts';
import { IMAGE_STILL_SHOWN, OWNER_NOT_FOUND } from './image.errors.ts';
import type { StoredImage } from './image.schemas.ts';

export function createImageRepo(db: Kysely<DB>) {
  const { run } = createRepoHelpers('image');

  return {
    create(image: StoredImage) {
      return run(
        async () => {
          await db.insertInto('image').values(image).execute();
        },
        { errorHandlers: mapCreateErrors() }
      );
    },

    findById(id: string) {
      return run(
        () =>
          db
            .selectFrom('image')
            .select(['id', 'ownerId', 'width', 'height', 'sizeBytes'])
            .where('id', '=', id)
            .executeTakeFirst(),
        { errorHandlers: {} }
      );
    },

    /** `IMAGE_STILL_SHOWN` while a post or a user shows the image. */
    delete(id: string) {
      return run(
        async () => {
          await db.deleteFrom('image').where('id', '=', id).execute();
        },
        { errorHandlers: mapDeleteErrors() }
      );
    },
  };
}

function mapCreateErrors() {
  return {
    FOREIGN_KEY_VIOLATION: (violation) => {
      switch (violation.column) {
        case 'ownerId':
          return OWNER_NOT_FOUND;
        default: {
          const unhandled: never = violation.column;
          throw new Error('Unhandled foreign key', { cause: unhandled });
        }
      }
    },
  } satisfies DbErrorHandlers<'image'>;
}

function mapDeleteErrors() {
  return { STILL_REFERENCED: () => IMAGE_STILL_SHOWN } satisfies DbErrorHandlers<'image'>;
}
