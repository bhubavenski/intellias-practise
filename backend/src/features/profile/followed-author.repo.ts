import { BaseRepo, transaction } from '../../lib/repo/index.ts';
import type { Author } from '../author/index.ts';

class FollowedAuthorRepo extends BaseRepo<'user_author_xref'> {
  constructor() {
    super('user_author_xref');
  }

  findByUser(userId: number) {
    return this.read<Author[]>(() =>
      this.db
        .selectFrom('user_author_xref')
        .innerJoin('author', 'author.id', 'user_author_xref.authorId')
        .select(['author.id', 'author.name', 'author.openLibraryKey', 'author.topWork'])
        .where('user_author_xref.userId', '=', userId)
        .orderBy('user_author_xref.position')
        .execute()
    );
  }

  /** In one transaction, so that a failed insert keeps the authors the user followed. */
  replaceForUser(userId: number, authorIds: number[]) {
    return transaction((trx) => this.withDb(trx).deleteAndInsert(userId, authorIds));
  }

  private deleteAndInsert(userId: number, authorIds: number[]) {
    const rows = authorIds.map((authorId, position) => ({ userId, authorId, position }));

    return this.write(async () => {
      await this.db.deleteFrom('user_author_xref').where('userId', '=', userId).execute();
      if (rows.length > 0) await this.db.insertInto('user_author_xref').values(rows).execute();
    });
  }
}

export const followedAuthorRepo = new FollowedAuthorRepo();
