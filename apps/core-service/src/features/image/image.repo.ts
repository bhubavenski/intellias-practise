import type { Kysely } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers, type DbErrorHandlers } from '../../lib/repo/index.ts';
import { USER_NOT_FOUND } from '../user/user.errors.ts';
import { IMAGE_STILL_SHOWN } from './image.errors.ts';
import type { OwnedImage } from './image.schemas.ts';

/**
 * core-service's copy of the images that a post or a user shows, with what core-service's queries
 * join on. media-service keeps the images themselves.
 */
export function createImageRepo(db: Kysely<DB>) {
  const { run } = createRepoHelpers('image');

  return {
    /** Keeps the row of an image that has one already, e.g. an avatar that becomes a cover too. */
    create(image: OwnedImage) {
      return run(
        async () => {
          await db
            .insertInto('image')
            .values({
              id: image.id,
              ownerId: image.ownerId,
              width: image.width,
              height: image.height,
            })
            .onConflict((conflict) => conflict.column('id').doNothing())
            .execute();
        },
        { errorHandlers: mapCreateErrors() }
      );
    },

    /** `IMAGE_STILL_SHOWN` while a post or a user shows the image. */
    delete(imageId: string) {
      return run(
        async () => {
          await db.deleteFrom('image').where('id', '=', imageId).execute();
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
        // The user was deleted after their access token was issued.
        case 'ownerId':
          return USER_NOT_FOUND;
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
