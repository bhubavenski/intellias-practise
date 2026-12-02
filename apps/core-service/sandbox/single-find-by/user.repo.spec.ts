import { AssertionError } from 'node:assert';
import { ok } from 'neverthrow';
import type { Pool } from 'pg';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import {
  createUserFinder,
  createUserLookups,
  type User,
  type UserLookups,
  type UserRepo,
} from './user.repo.ts';

const ivan: User = {
  id: 1,
  name: 'Ivan',
  age: 30,
  email: 'ivan@example.com',
  city: 'Sofia',
  emailIsPublic: true,
};

describe('createUserFinder', () => {
  let userLookups: Mocked<UserLookups>;
  let userRepo: UserRepo;

  beforeEach(() => {
    userLookups = {
      genericFindBy: vi.fn(async () => ok([ivan])),
      findByName: vi.fn(async () => ok([ivan])),
      findByAge: vi.fn(async () => ok({ users: [ivan], total: 1 })),
      findByEmail: vi.fn(async () => ok(ivan)),
      findByCity: vi.fn(async () => ok([ivan])),
    };
    userRepo = { findBy: createUserFinder(userLookups) };
  });

  test('sends a query by email to the email lookup alone', async () => {
    await userRepo.findBy({ email: 'ivan@example.com' });

    expect(userLookups.findByEmail).toHaveBeenCalledExactlyOnceWith(
      { email: 'ivan@example.com' },
      userLookups.genericFindBy
    );
    expect(userLookups.genericFindBy).not.toHaveBeenCalled();
  });

  test('sends a mix of name and age to the generic lookup', async () => {
    await userRepo.findBy({ name: 'Ivan', age: 30 });

    expect(userLookups.genericFindBy).toHaveBeenCalledExactlyOnceWith({ name: 'Ivan', age: 30 });
    expect(userLookups.findByName).not.toHaveBeenCalled();
    expect(userLookups.findByAge).not.toHaveBeenCalled();
  });
});

describe('createUserLookups', () => {
  describe('genericFindBy', () => {
    let db: { query: ReturnType<typeof vi.fn> };
    let genericFindBy: UserLookups['genericFindBy'];

    beforeEach(() => {
      db = { query: vi.fn(async () => ({ rows: [ivan] })) };
      genericFindBy = createUserLookups(db as unknown as Pool).genericFindBy;
    });

    test('compares the column of one filter with its value', async () => {
      await genericFindBy({ city: 'Sofia' });

      expect(db.query).toHaveBeenCalledExactlyOnceWith(
        expect.stringContaining('where "city" = $1 order by'),
        ['Sofia']
      );
    });

    test('compares the column of each filter with its value, joined with and', async () => {
      await genericFindBy({ city: 'Sofia', age: 30, name: 'Ivan' });

      expect(db.query).toHaveBeenCalledExactlyOnceWith(
        expect.stringContaining('where "city" = $1 and "age" = $2 and "name" = $3 order by'),
        ['Sofia', 30, 'Ivan']
      );
    });

    test('throws for id, a column of user but not a filter, without querying', async () => {
      const queryWithId = { id: 1 } as unknown as { name: string };

      await expect(genericFindBy(queryWithId)).rejects.toThrow(AssertionError);
      expect(db.query).not.toHaveBeenCalled();
    });

    test('throws for a key such as constructor, which every object inherits', async () => {
      const queryWithConstructor = { constructor: 'x' } as unknown as { name: string };

      await expect(genericFindBy(queryWithConstructor)).rejects.toThrow(AssertionError);
      expect(db.query).not.toHaveBeenCalled();
    });
  });
});
