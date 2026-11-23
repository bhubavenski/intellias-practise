import type { Kysely } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers } from '../../lib/repo/index.ts';

export function createBioRepo(db: Kysely<DB>) {
  const { run, write } = createRepoHelpers('user');

  return {
    /** `undefined` when there's no user with this id. */
    async findByUser(userId: number) {
      const found = await run(() =>
        db.selectFrom('user').select('bio').where('id', '=', userId).executeTakeFirst()
      );
      return found.map((row) => row?.bio);
    },

    /** `false` when there's no user with this id. */
    async replaceForUser(userId: number, bio: string) {
      const updated = await write(
        () => db.updateTable('user').set({ bio }).where('id', '=', userId).executeTakeFirst(),
        { unique: [], references: [] }
      );
      return updated.map(({ numUpdatedRows }) => numUpdatedRows > 0n);
    },
  };
}
