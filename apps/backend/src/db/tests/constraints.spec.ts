import type {
  ReferenceKeysOf,
  ReferencingTablesOf,
  UniqueKeysOf,
} from '@library-community/service-lib';
import { describe, expect, expectTypeOf, test } from 'vitest';
import { constraints, type BackendRepoTypes } from '../constraints.ts';

describe('constraints', () => {
  test('lists a constraint under its name', () => {
    expect(constraints.user_name_key).toEqual({
      table: 'user',
      kind: 'unique',
      columns: ['name'],
    });
  });

  test('lists a unique index on an expression, with the column the expression uses', () => {
    expect(constraints.user_email_key).toEqual({
      table: 'user',
      kind: 'unique',
      columns: ['email'],
    });
  });
});

describe('key types', () => {
  test("types a table's keys from the catalog", () => {
    expectTypeOf<UniqueKeysOf<BackendRepoTypes, 'user'>>().toEqualTypeOf<'email' | 'name'>();
    expectTypeOf<ReferenceKeysOf<BackendRepoTypes, 'tag'>>().toBeNever();
  });

  test('joins the columns of a key on more than one column', () => {
    expectTypeOf<
      UniqueKeysOf<BackendRepoTypes, 'content'>
    >().toEqualTypeOf<'authorId_idempotencyKey'>();
  });

  test('types the tables whose foreign keys point to a table', () => {
    expectTypeOf<ReferencingTablesOf<BackendRepoTypes, 'image'>>().toEqualTypeOf<'post' | 'user'>();
    expectTypeOf<ReferencingTablesOf<BackendRepoTypes, 'user_follow_xref'>>().toBeNever();
  });
});
