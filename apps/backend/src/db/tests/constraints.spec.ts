import { describe, expect, expectTypeOf, test } from 'vitest';
import {
  findConstraint,
  type ReferenceKeysOf,
  type ReferencingTablesOf,
  type UniqueKeysOf,
} from '../constraints.ts';

describe('findConstraint', () => {
  test('finds a constraint by its name', () => {
    expect(findConstraint('user_name_key')).toEqual({
      table: 'user',
      kind: 'unique',
      columns: ['name'],
    });
  });

  test('finds a unique index on an expression, by the column the expression uses', () => {
    expect(findConstraint('user_email_key')).toEqual({
      table: 'user',
      kind: 'unique',
      columns: ['email'],
    });
  });

  test.each([undefined, 'missing_key', 'toString'])('gives undefined for %s', (name) => {
    expect(findConstraint(name)).toBeUndefined();
  });
});

describe('key types', () => {
  test("types a table's keys from the catalog", () => {
    expectTypeOf<UniqueKeysOf<'user'>>().toEqualTypeOf<'email' | 'name'>();
    expectTypeOf<ReferenceKeysOf<'tag'>>().toBeNever();
  });

  test('joins the columns of a key on more than one column', () => {
    expectTypeOf<UniqueKeysOf<'content'>>().toEqualTypeOf<'authorId_idempotencyKey'>();
  });

  test('types the tables whose foreign keys point to a table', () => {
    expectTypeOf<ReferencingTablesOf<'image'>>().toEqualTypeOf<'post' | 'user'>();
    expectTypeOf<ReferencingTablesOf<'user_follow_xref'>>().toBeNever();
  });
});
