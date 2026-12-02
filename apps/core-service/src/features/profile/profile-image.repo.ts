import { transaction } from '@library-community/service-lib';
import type { Kysely, Transaction } from 'kysely';
import { ok, safeTry } from 'neverthrow';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers, type DbErrorHandlers } from '../../lib/repo/index.ts';
import { UNKNOWN_IMAGE } from '../image/image.errors.ts';
import { createImageRepo } from '../image/image.repo.ts';
import { imageFromJoin, type OwnedImage } from '../image/index.ts';
import { createOutboxRepo } from '../outbox/outbox.repo.ts';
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
     * one's image as the one it replaced. A new avatar also writes the `user.changed` event in the
     * transaction, for catalog-service's copy of the reviewers.
     */
    replaceForUser(userId: number, slot: ProfileImageSlot, image: OwnedImage | null) {
      return transaction(db, async (trx) =>
        safeTry(async function* () {
          if (image !== null) yield* await createImageRepo(trx).create(image);
          const replaced = yield* await lockAndReplace(
            trx,
            userId,
            COLUMN_OF[slot],
            image?.id ?? null
          );
          if (replaced === undefined) return ok(undefined);

          if (slot === 'avatar') {
            let avatar = null;
            if (image !== null) avatar = { id: image.id, width: image.width, height: image.height };
            yield* await createOutboxRepo(trx).add({
              type: 'user.changed',
              payload: { userId, name: replaced.name, avatar },
            });
          }
          return ok({ replacedImageId: replaced.replacedImageId });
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
          .select(['name', 'avatarImageId', 'coverImageId'])
          .where('id', '=', userId)
          .forUpdate()
          .executeTakeFirst();
        if (row === undefined) return undefined;

        await trx.updateTable('user').set(column, imageId).where('id', '=', userId).execute();
        return { replacedImageId: row[column], name: row.name };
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
