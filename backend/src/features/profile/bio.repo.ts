import { BaseRepo } from '../../lib/repo/index.ts';

class BioRepo extends BaseRepo<'user'> {
  constructor() {
    super('user');
  }

  /** `undefined` when there's no user with this id. */
  async findByUser(userId: number) {
    const found = await this.read(() =>
      this.db.selectFrom('user').select('bio').where('id', '=', userId).executeTakeFirst()
    );
    return found.map((row) => row?.bio);
  }

  /** `false` when there's no user with this id. */
  async replaceForUser(userId: number, bio: string) {
    const updated = await this.write(
      () => this.db.updateTable('user').set({ bio }).where('id', '=', userId).executeTakeFirst(),
      { unique: [], references: [] }
    );
    return updated.map(({ numUpdatedRows }) => numUpdatedRows > 0n);
  }
}

export const bioRepo = new BioRepo();
