import type { Result } from 'neverthrow';
import type { Pool } from 'pg';
import { describe, expectTypeOf, test } from 'vitest';
import type { SomeOf } from '../single-get-by/finder.ts';
import {
  createUserFinder,
  createUserRepo,
  type EmailHidden,
  type User,
  type UserFilters,
  type UserPage,
} from './user.repo.ts';

declare const db: Pool;
declare const queryFromForm: SomeOf<UserFilters>;
declare const emailOrAge: { email: string } | { age: number };

const userRepo = createUserRepo(db);
userRepo.findBy({age: 1})
describe('createUserRepo', () => {
  test('hands out the finder that createUserFinder builds as findBy', () => {
    expectTypeOf(userRepo.findBy).toEqualTypeOf<ReturnType<typeof createUserFinder>>();
  });
  describe('the result type of findBy', () => {
    test('is the name lookup’s list for a query by name', () => {
      expectTypeOf(userRepo.findBy({ name: 'Ivan' })).toEqualTypeOf<ByName>();
    });

    test('is the age lookup’s page for a query by age', () => {
      expectTypeOf(userRepo.findBy({ age: 30 })).toEqualTypeOf<ByAge>();
    });

    test('is the email lookup’s one user, or EMAIL_HIDDEN, for a query by email', () => {
      expectTypeOf(userRepo.findBy({ email: 'ivan@example.com' })).toEqualTypeOf<ByEmail>();
    });

    test('is the generic lookup’s list for a query by city, which the city lookup calls', () => {
      expectTypeOf(userRepo.findBy({ city: 'Sofia' })).toEqualTypeOf<ByAnyMix>();
    });

    test('is the generic lookup’s list for a mix of filters with no lookup of its own', () => {
      const byNameAndAge = userRepo.findBy({ name: 'Ivan', age: 30 });

      expectTypeOf(byNameAndAge).toEqualTypeOf<ByAnyMix>();
    });

    test('is the generic lookup’s list for a mix that includes a filter with a lookup', () => {
      const byEmailAndCity = userRepo.findBy({ email: 'ivan@example.com', city: 'Sofia' });

      expectTypeOf(byEmailAndCity).toEqualTypeOf<ByAnyMix>();
    });

    test('is every lookup’s result for a query whose filters are known only at runtime', () => {
      expectTypeOf(userRepo.findBy(queryFromForm)).toEqualTypeOf<ByName | ByAge | ByEmail>();
    });

    test('is the result of either lookup for a query of one of two shapes', () => {
      expectTypeOf(userRepo.findBy(emailOrAge)).toEqualTypeOf<ByEmail | ByAge>();
    });
  });

  describe('the errors findBy can return', () => {
    test('have no EMAIL_HIDDEN for a query by name', async () => {
      const byName = await userRepo.findBy({ name: 'Ivan' });

      expectTypeOf(byName.isErr() ? byName.error : null).toEqualTypeOf<null>();
    });

    test('have EMAIL_HIDDEN for a query by email', async () => {
      const byEmail = await userRepo.findBy({ email: 'ivan@example.com' });

      expectTypeOf(byEmail.isErr() ? byEmail.error : null).toEqualTypeOf<EmailHidden | null>();
    });
  });

  describe('the query findBy takes', () => {
    test('rejects a query with no filter', () => {
      // @ts-expect-error
      userRepo.findBy({});
    });

    test('rejects a key that no filter has', () => {
      // @ts-expect-error
      userRepo.findBy({ name: 'Ivan', nme: 'Ivan' });
    });

    test('rejects id, which is a column of user but not a filter', () => {
      // @ts-expect-error
      userRepo.findBy({ id: 1 });
    });

    test('rejects a filter of the wrong type', () => {
      // @ts-expect-error
      userRepo.findBy({ age: '30' });
    });
  });
});

type ByName = Promise<Result<User[], never>>;
type ByAge = Promise<Result<UserPage, never>>;
type ByEmail = Promise<Result<User | undefined, EmailHidden>>;
type ByAnyMix = Promise<Result<User[], never>>;
