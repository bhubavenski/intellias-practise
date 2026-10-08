import { BaseRepo } from '../../lib/repo/index.js';

class RefreshTokenRepo extends BaseRepo<'refresh_token'> {
  constructor() {
    super('refresh_token');
  }

  create(token: { id: string; userId: number; expiresAt: Date }) {
    return this.write(() => this.db.insertInto('refresh_token').values(token).execute());
  }

  async exists(id: string) {
    const found = await this.read(() =>
      this.db.selectFrom('refresh_token').select('id').where('id', '=', id).executeTakeFirst()
    );
    return found.map((row) => row !== undefined);
  }

  /** Deleting a token that isn't there isn't an error. */
  delete(id: string) {
    return this.run(() => this.db.deleteFrom('refresh_token').where('id', '=', id).execute());
  }
}

export const refreshTokenRepo = new RefreshTokenRepo();
