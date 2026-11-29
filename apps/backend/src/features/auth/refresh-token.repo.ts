import type { Kysely } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers, type DbErrorHandlers } from '../../lib/repo/index.ts';
import { USER_NOT_FOUND } from '../user/user.errors.ts';

export function createRefreshTokenRepo(db: Kysely<DB>) {
  const { run } = createRepoHelpers('refresh_token');

  return {
    create(token: { id: string; userId: number; expiresAt: Date }) {
      return run(
        () => db.insertInto('refresh_token').values(token).execute(),
        { errorHandlers: mapCreateErrors() }
      );
    },

    async exists(id: string) {
      const found = await run(
        () =>
          db.selectFrom('refresh_token').select('id').where('id', '=', id).executeTakeFirst(),
        { errorHandlers: {} }
      );
      return found.map((row) => row !== undefined);
    },

    /** Deleting a token that isn't there isn't an error. */
    delete(id: string) {
      return run(
        () => db.deleteFrom('refresh_token').where('id', '=', id).execute(),
        { errorHandlers: {} }
      );
    },
  };
}

function mapCreateErrors() {
  return {
    FOREIGN_KEY_VIOLATION: (violation) => {
      switch (violation.column) {
        case 'userId':
          return USER_NOT_FOUND;
        default: {
          const unhandled: never = violation.column;
          throw new Error('Unhandled foreign key', { cause: unhandled });
        }
      }
    },
  } satisfies DbErrorHandlers<'refresh_token'>;
}
