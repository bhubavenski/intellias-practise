import { sql, type Kysely } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers, type DbErrorHandlers } from '../../lib/repo/index.ts';
import { USER_NOT_FOUND } from '../user/user.errors.ts';
import { IDEMPOTENCY_KEY_TAKEN } from './post.errors.ts';
import type { Visibility } from './visibility.ts';

/** The part that every kind of content shares: its author, visibility, book and times. */
export function createContentRepo(db: Kysely<DB>) {
  const { run } = createRepoHelpers('content');

  return {
    async create(content: NewContent) {
      const inserted = await run(
        () => db.insertInto('content').values(content).returning('id').executeTakeFirstOrThrow(),
        { errorHandlers: mapCreateErrors() }
      );
      return inserted.map(({ id }) => id);
    },

    /** Sets `updatedAt` too, also when `changes` is empty. */
    change(id: number, changes: ContentChanges) {
      return run(
        async () => {
          await db
            .updateTable('content')
            .set({ ...changes, updatedAt: sql`now()` })
            .where('id', '=', id)
            .execute();
        },
        { errorHandlers: {} }
      );
    },

    /** Its kind's row, its tags, and later its likes and comments, go with it. */
    delete(id: number) {
      return run(
        async () => {
          await db.deleteFrom('content').where('id', '=', id).execute();
        },
        { errorHandlers: {} }
      );
    },
  };
}

function mapCreateErrors() {
  return {
    DUPLICATE_KEY: (violation) => {
      switch (violation.column) {
        case 'authorId_idempotencyKey':
          return IDEMPOTENCY_KEY_TAKEN;
        default: {
          const unhandled: never = violation.column;
          throw new Error('Unhandled unique key', { cause: unhandled });
        }
      }
    },
    FOREIGN_KEY_VIOLATION: (violation) => {
      switch (violation.column) {
        // The author was deleted after their token was issued.
        case 'authorId':
          return USER_NOT_FOUND;
        case 'bookId':
          return undefined;
        default: {
          const unhandled: never = violation.column;
          throw new Error('Unhandled foreign key', { cause: unhandled });
        }
      }
    },
  } satisfies DbErrorHandlers<'content'>;
}

export type ContentChanges = { visibility?: Visibility; bookId?: number | null };

type NewContent = {
  authorId: number;
  kind: 'post';
  visibility: Visibility;
  bookId: number | null;
  idempotencyKey: string | null;
};