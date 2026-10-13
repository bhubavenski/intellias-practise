import { BaseRepo } from '../../lib/repo/index.js';
import type { CreateUser, User, UserWithPasswordHash } from './user.schemas.ts';

class UserRepo extends BaseRepo<'user'> {
  constructor() {
    super('user');
  }

  findByName(name: string) {
    return this.read<UserWithPasswordHash | undefined>(() =>
      this.db
        .selectFrom('user')
        .selectAll()
        .where('name', '=', name)
        .executeTakeFirst()
    );
  }

  findById(id: number) {
    return this.read<User | undefined>(() =>
      this.db
        .selectFrom('user')
        .select(['id', 'name'])
        .where('id', '=', id)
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
    return query.map(({ id }): User => ({ id, name: user.name }));
  }
}

export const userRepo = new UserRepo();
