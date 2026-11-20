import { sql } from 'kysely';
import { BaseRepo } from '../../lib/repo/index.ts';

type NewContent = {
  authorId: number;
  kind: 'post';
  visibility: string;
  bookId: number | null;
  idempotencyKey: string | null;
};

type ContentChange = { visibility: string; bookId: number | null };

/** The part that every kind of content shares: its author, visibility, book and times. */
class ContentRepo extends BaseRepo<'content'> {
  constructor() {
    super('content');
  }

  async create(content: NewContent) {
    const inserted = await this.write(() =>
      this.db.insertInto('content').values(content).returning('id').executeTakeFirstOrThrow()
    );
    return inserted.map(({ id }) => id);
  }

  /** Sets `updatedAt` too. */
  change(id: number, { visibility, bookId }: ContentChange) {
    return this.write(async () => {
      await this.db
        .updateTable('content')
        .set({ visibility, bookId, updatedAt: sql`now()` })
        .where('id', '=', id)
        .execute();
    });
  }

  /** Its kind's row, its tags, and later its likes and comments, go with it. */
  delete(id: number) {
    return this.run(async () => {
      await this.db.deleteFrom('content').where('id', '=', id).execute();
    });
  }
}

export const contentRepo = new ContentRepo();
