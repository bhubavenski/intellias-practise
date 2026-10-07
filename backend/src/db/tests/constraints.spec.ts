import { describe, expect, expectTypeOf, test } from 'vitest';
import {
  findConstraint,
  keysOf,
  type ReferenceKeysOf,
  type UniqueKeysOf,
} from '../constraints.js';

describe('findConstraint', () => {
  test('finds a constraint by its name', () => {
    expect(findConstraint('user_name_key')).toEqual({
      table: 'user',
      kind: 'unique',
      columns: ['name'],
    });
  });

  test.each([undefined, 'missing_key', 'toString'])('gives undefined for %s', (name) => {
    expect(findConstraint(name)).toBeUndefined();
  });
});

describe('keysOf', () => {
  test("lists a table's unique keys", () => {
    expect(keysOf('user', 'unique')).toEqual(['name']);
  });

  test('gives an empty list when the table has no such constraint', () => {
    expect(keysOf('user', 'foreign')).toEqual([]);
  });

  test('types the keys from the catalog', () => {
    expectTypeOf<UniqueKeysOf<'user'>>().toEqualTypeOf<'name'>();
    expectTypeOf<ReferenceKeysOf<'user'>>().toBeNever();
  });
});
