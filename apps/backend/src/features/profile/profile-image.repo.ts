import { transaction } from '@library-community/service-lib';
import type { Kysely, Transaction } from 'kysely';
import { safeTry } from 'neverthrow';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers, type DbErrorHandlers } from '../../lib/repo/index.ts';
import { UNKNOWN_IMAGE } from '../image/image.errors.ts';
import { createImageRepo } from '../image/image.repo.ts';
import { imageFromJoin, type OwnedImage } from '../image/index.ts';
import type { ProfileImages, ProfileImageSlot } from './profile.schemas.ts';

const COLUMN_OF = {
  avatar: 'avatarImageId',
  cover: 'coverImageId',
} as const satisfies Record<ProfileImageSlot, string>;

export function createProfileImageRepo(db: Kysely<DB>) {
  const { run } = createRepoHelpers('user');

  return {
    /** `undefined` when there's no user with this id. */
    findByUser(userId: number) {
      return run(
        async () => {
          const row = await db
            .selectFrom('user')
            .leftJoin('image as avatar', 'avatar.id', 'user.avatarImageId')
            .leftJoin('image as cover', 'cover.id', 'user.coverImageId')
            .select([
              'avatar.id as avatarId',
              'avatar.width as avatarWidth',
              'avatar.height as avatarHeight',
              'cover.id as coverId',
              'cover.width as coverWidth',
              'cover.height as coverHeight',
            ])
            .where('user.id', '=', userId)
            .executeTakeFirst();
          if (row === undefined) return undefined;

          return {
            avatar: imageFromJoin(row.avatarId, row.avatarWidth, row.avatarHeight),
            cover: imageFromJoin(row.coverId, row.coverWidth, row.coverHeight),
          };
        },
        { errorHandlers: {} }
      );
    },

    /**
     * Creates the copy of the image and puts it in the slot, in one transaction. Returns the id of
     * the image it replaced, or `undefined` when there's no user with this id. The user's row stays
     * locked until the change commits, so that a replacement running at the same time gets this
     * one's image as the one it replaced.
     */
    replaceForUser(userId: number, slot: ProfileImageSlot, image: OwnedImage | null) {
      return transaction(db, async (trx) =>
        safeTry(async function* () {
          if (image !== null) yield* await createImageRepo(trx).create(image);
          return await lockAndReplace(trx, userId, COLUMN_OF[slot], image?.id ?? null);
        })
      );
    },
  };

  function lockAndReplace(
    trx: Transaction<DB>,
    userId: number,
    column: (typeof COLUMN_OF)[ProfileImageSlot],
    imageId: string | null
  ) {
    return run(
      async () => {
        const row = await trx
          .selectFrom('user')
          .select(['avatarImageId', 'coverImageId'])
          .where('id', '=', userId)
          .forUpdate()
          .executeTakeFirst();
        if (row === undefined) return undefined;

        await trx.updateTable('user').set(column, imageId).where('id', '=', userId).execute();
        return { replacedImageId: row[column] };
      },
      { errorHandlers: mapReplaceErrors() }
    );
  }
}

function mapReplaceErrors() {
  return {
    FOREIGN_KEY_VIOLATION: (violation) => {
      switch (violation.column) {
        // The image was deleted after the check.
        case 'avatarImageId':
        case 'coverImageId':
          return UNKNOWN_IMAGE;
        default: {
          const unhandled: never = violation.column;
          throw new Error('Unhandled foreign key', { cause: unhandled });
        }
      }
    },
  } satisfies DbErrorHandlers<'user'>;
}
