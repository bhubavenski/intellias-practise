import { sql, type Kysely } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers } from '../../lib/repo/index.ts';
import type { Visibility } from './visibility.ts';

/** The part that every kind of content shares: its author, visibility, book and times. */
export function createContentRepo(db: Kysely<DB>) {
  const { run, write } = createRepoHelpers('content');

  return {
    async create(content: NewContent) {
      const inserted = await write(() =>
        db.insertInto('content').values(content).returning('id').executeTakeFirstOrThrow()
      );
      return inserted.map(({ id }) => id);
    },

    /** Sets `updatedAt` too. */
    change(id: number, { visibility, bookId }: ContentChange) {
      return write(async () => {
        await db
          .updateTable('content')
          .set({ visibility, bookId, updatedAt: sql`now()` })
          .where('id', '=', id)
          .execute();
      });
    },

    /** Its kind's row, its tags, and later its likes and comments, go with it. */
    delete(id: number) {
      return run(async () => {
        await db.deleteFrom('content').where('id', '=', id).execute();
      });
    },
  };
}

type NewContent = {
  authorId: number;
  kind: 'post';
  visibility: Visibility;
  bookId: number | null;
  idempotencyKey: string | null;
};

type ContentChange = { visibility: Visibility; bookId: number | null };
