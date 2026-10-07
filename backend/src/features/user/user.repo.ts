import { BaseRepo } from '../../lib/repo/index.js';
import type { CreateUser, User } from './user.schemas.js';

class UserRepo extends BaseRepo<'user'> {
  constructor() {
    super('user');
  }

  findByName(name: string) {
    return this.read<User | undefined>(() =>
      this.db
        .selectFrom('user')
        .selectAll()
        .where('name', '=', name)
        .executeTakeFirst()
    );
  }

  async create(user: CreateUser) {
    const query = await this.write(() =>
      this.db
        .insertInto('user')
        .values({ name: user.name, password: user.password })
        .returning('id')
        .executeTakeFirstOrThrow()
    );
    return query.map(({ id }): User => ({ ...user, id }));
  }
}

export const userRepo = new UserRepo();
