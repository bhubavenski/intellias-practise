import type { Kysely } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers } from '../../lib/repo/index.ts';

export function createRefreshTokenRepo(db: Kysely<DB>) {
  const { run, write } = createRepoHelpers('refresh_token');

  return {
    create(token: { id: string; userId: number; expiresAt: Date }) {
      return write(() => db.insertInto('refresh_token').values(token).execute());
    },

    async exists(id: string) {
      const found = await run(() =>
        db.selectFrom('refresh_token').select('id').where('id', '=', id).executeTakeFirst()
      );
      return found.map((row) => row !== undefined);
    },

    /** Deleting a token that isn't there isn't an error. */
    delete(id: string) {
      return run(() => db.deleteFrom('refresh_token').where('id', '=', id).execute());
    },
  };
}
