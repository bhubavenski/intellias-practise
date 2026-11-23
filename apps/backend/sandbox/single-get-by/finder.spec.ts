import { describe, expect, test, vi } from 'vitest';
import { defineFinder } from './finder.ts';

type Filters = { id: number; name: string; age: number };

function makeLookups() {
  return {
    generic: vi.fn((query: Partial<Filters>) => ({ from: 'generic', query })),
    byName: vi.fn((query: Pick<Filters, 'name'>) => ({ from: 'name', query })),
    byNameAndAge: vi.fn((query: Pick<Filters, 'name' | 'age'>) => ({ from: 'name+age', query })),
  };
}

describe('defineFinder', () => {
  test('calls the lookup whose keys are exactly the query’s', () => {
    const lookups = makeLookups();
    const findBy = defineFinder<Filters>()
      .generic(lookups.generic)
      .on(['name'], lookups.byName)
      .on(['name', 'age'], lookups.byNameAndAge)
      .build();

    expect(findBy({ name: 'ivan', age: 30 })).toEqual({
      from: 'name+age',
      query: { name: 'ivan', age: 30 },
    });
    expect(lookups.byName).not.toHaveBeenCalled();
  });

  test('matches the keys in any order', () => {
    const lookups = makeLookups();
    const findBy = defineFinder<Filters>()
      .generic(lookups.generic)
      .on(['name', 'age'], lookups.byNameAndAge)
      .build();

    expect(findBy({ age: 30, name: 'ivan' }).from).toBe('name+age');
  });

  test('calls the lookup given the keys name, name for a query with just name', () => {
    const lookups = makeLookups();
    const findBy = defineFinder<Filters>()
      .generic(lookups.generic)
      .on(['name', 'name'], lookups.byName)
      .build();

    expect(findBy({ name: 'ivan' }).from).toBe('name');
  });

  test('calls the generic lookup for a mix with no lookup of its own', () => {
    const lookups = makeLookups();
    const findBy = defineFinder<Filters>()
      .generic(lookups.generic)
      .on(['name'], lookups.byName)
      .build();

    expect(findBy({ id: 1, name: 'ivan' })).toEqual({
      from: 'generic',
      query: { id: 1, name: 'ivan' },
    });
  });

  test('gives a lookup the generic one, to build on it', () => {
    const lookups = makeLookups();
    const findBy = defineFinder<Filters>()
      .generic(lookups.generic)
      .on(['name'], ({ name }, generic) => generic({ name: name.toLowerCase() }))
      .build();

    expect(findBy({ name: 'IVAN' })).toEqual({ from: 'generic', query: { name: 'ivan' } });
  });

  test('throws for a second lookup with the same keys, when the types are bypassed', () => {
    const builder = defineFinder<Filters>()
      .generic(makeLookups().generic)
      .on(['name', 'age'], (query) => query);

    // @ts-expect-error: the same keys, in another order
    expect(() => builder.on(['age', 'name'], (query) => query)).toThrow(
      'Keys age, name already have a lookup'
    );
  });
});
