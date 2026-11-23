import { describe, expectTypeOf, test } from 'vitest';
import { defineFinder, type SomeOf } from './finder.ts';

type UserFilters = { id: number; name: string; email: string; age: number };

type GenericResult = { from: 'generic'; query: Partial<UserFilters> };

const userFinderBuilder = defineFinder<UserFilters>()
  .generic((query): GenericResult => ({ from: 'generic', query }))
  .on(['email'], ({ email }) => email.length)
  .on(['name', 'age'], ({ name, age }) => `${name} is ${age}`);

const getUserBy = userFinderBuilder.build();

declare const queryFromForm: SomeOf<UserFilters>;
declare const queryWithOptionalAge: { name: string; age?: number };
declare const emailOrNameAndAge: { email: string } | { name: string; age: number };
declare const partialQuery: Partial<UserFilters>;
declare const nullableEmailQuery: { email: string | null };
declare const filterName: 'name' | 'email';

describe('defineFinder', () => {
  describe('the query a finder takes', () => {
    test('rejects a query with no filter', () => {
      // @ts-expect-error
      getUserBy({});
    });

    test('rejects a query typed Partial<UserFilters>, which may have no filter', () => {
      // @ts-expect-error
      getUserBy(partialQuery);
    });

    test('rejects a key that no filter has, next to a known one', () => {
      // @ts-expect-error
      getUserBy({ name: 'ivan', nme: 'ivan' });
    });

    test('rejects a key that no filter has in a query stored in a variable', () => {
      const queryWithTypo = { name: 'ivan', nme: 'ivan' };

      // @ts-expect-error
      getUserBy(queryWithTypo);
    });

    test('rejects a filter of the wrong type', () => {
      // @ts-expect-error
      getUserBy({ age: '30' });
    });

    test('rejects a filter set to undefined', () => {
      // @ts-expect-error
      getUserBy({ email: 'ivan@example.com', name: undefined });
    });

    test('rejects a filter that may be null', () => {
      // @ts-expect-error
      getUserBy(nullableEmailQuery);
    });

    test('rejects a query whose key is computed from a union of names', () => {
      // @ts-expect-error
      getUserBy({ [filterName]: 'ivan' });
    });
  });

  describe('the result type', () => {
    test('is the generic lookup’s result for a key with no lookup of its own', () => {
      expectTypeOf(getUserBy({ id: 1 })).toEqualTypeOf<GenericResult>();
    });

    test('is the generic lookup’s result for a mix with no lookup of its own', () => {
      const byNameAndEmail = getUserBy({ name: 'ivan', email: 'ivan@example.com' });

      expectTypeOf(byNameAndEmail).toEqualTypeOf<GenericResult>();
    });

    test('is the result of the lookup for exactly these keys', () => {
      expectTypeOf(getUserBy({ email: 'ivan@example.com' })).toEqualTypeOf<number>();
    });

    test('is the result of the lookup for these keys written in another order', () => {
      expectTypeOf(getUserBy({ age: 30, name: 'ivan' })).toEqualTypeOf<string>();
    });

    test('is every lookup’s result for a query with an optional filter', () => {
      expectTypeOf(getUserBy(queryWithOptionalAge)).toEqualTypeOf<
        number | string | GenericResult
      >();
    });

    test('is every lookup’s result for a query typed SomeOf<UserFilters>', () => {
      expectTypeOf(getUserBy(queryFromForm)).toEqualTypeOf<number | string | GenericResult>();
    });

    test('is the result of either lookup for a query of one of two shapes', () => {
      expectTypeOf(getUserBy(emailOrNameAndAge)).toEqualTypeOf<number | string>();
    });
  });

  describe('the keys given to on', () => {
    test('rejects a key that no filter has', () => {
      // @ts-expect-error
      userFinderBuilder.on(['nme'], () => 'typo');
    });

    test('rejects an empty list of keys', () => {
      // @ts-expect-error
      userFinderBuilder.on([], () => 'no keys');
    });

    test('rejects keys that already have a lookup, written in another order', () => {
      // @ts-expect-error
      userFinderBuilder.on(['age', 'name'], () => 'again');
    });
  });

  describe('the lookup given to on', () => {
    test('gets exactly its own filters, all of them required', () => {
      userFinderBuilder.on(['id'], (query) => {
        expectTypeOf(query).toEqualTypeOf<{ id: number }>();
      });
    });

    test('rejects a lookup that reads a filter outside its keys', () => {
      // @ts-expect-error
      userFinderBuilder.on(['id'], (query: { id: number; name: string }) => query.name);
    });

    test('rejects a lookup that expects a filter of another type', () => {
      // @ts-expect-error
      userFinderBuilder.on(['id'], (query: { id: string }) => query.id);
    });
  });

  describe('the generic lookup', () => {
    test('rejects a generic lookup that needs every filter', () => {
      // @ts-expect-error
      defineFinder<UserFilters>().generic((query: UserFilters) => query);
    });
  });

  describe('the order of the steps', () => {
    test('offers neither on nor build before the generic lookup', () => {
      expectTypeOf(defineFinder<UserFilters>()).not.toHaveProperty('on');
      expectTypeOf(defineFinder<UserFilters>()).not.toHaveProperty('build');
    });

    test('offers no on after build', () => {
      expectTypeOf(getUserBy).not.toHaveProperty('on');
    });
  });
});
