import { BaseRepo, transaction } from '../../lib/repo/index.ts';
import type { Tag } from '../tag/index.ts';

class InterestRepo extends BaseRepo<'user_interest'> {
  constructor() {
    super('user_interest');
  }

  findByUser(userId: number) {
    return this.read<Tag[]>(() =>
      this.db
        .selectFrom('user_interest')
        .innerJoin('tag', 'tag.id', 'user_interest.tagId')
        .select(['tag.id', 'tag.name'])
        .where('user_interest.userId', '=', userId)
        .orderBy('user_interest.position')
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
      await this.db.deleteFrom('user_interest').where('userId', '=', userId).execute();
      if (rows.length > 0) await this.db.insertInto('user_interest').values(rows).execute();
    });
  }
}

export const interestRepo = new InterestRepo();
