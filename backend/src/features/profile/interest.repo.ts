import { BaseRepo, transaction } from '../../lib/repo/index.ts';
import type { Tag } from '../tag/index.ts';

class InterestRepo extends BaseRepo<'user_tag_xref'> {
  constructor() {
    super('user_tag_xref');
  }

  findByUser(userId: number) {
    return this.read<Tag[]>(() =>
      this.db
        .selectFrom('user_tag_xref')
        .innerJoin('tag', 'tag.id', 'user_tag_xref.tagId')
        .select(['tag.id', 'tag.name'])
        .where('user_tag_xref.userId', '=', userId)
        .orderBy('user_tag_xref.position')
        .execute()
    );
  }

  /** In one transaction, so that a failed insert keeps the user's old interests. */
  replaceForUser(userId: number, tagIds: number[]) {
    return transaction((trx) => this.withDb(trx).deleteAndInsert(userId, tagIds));
  }

  private deleteAndInsert(userId: number, tagIds: number[]) {
    const rows = tagIds.map((tagId, position) => ({ userId, tagId, position }));

    return this.write(async () => {
      await this.db.deleteFrom('user_tag_xref').where('userId', '=', userId).execute();
      if (rows.length > 0) await this.db.insertInto('user_tag_xref').values(rows).execute();
    });
  }
}

export const interestRepo = new InterestRepo();
