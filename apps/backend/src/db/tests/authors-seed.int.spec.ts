import { expect, test } from 'vitest';
import { db } from '../db.ts';
import { seed, upsertAuthors } from '../seeds/authors.ts';

async function countAuthors(): Promise<number> {
  const row = await db
    .selectFrom('author')
    .select((eb) => eb.fn.countAll<string>().as('count'))
    .executeTakeFirstOrThrow();
  return Number(row.count);
}

async function authorsInTheCatalog() {
  return db
    .selectFrom('author')
    .select(['openLibraryKey', 'name', 'topWork'])
    .orderBy('openLibraryKey')
    .execute();
}

test('updates an author whose key is in the catalog, and adds the new ones', async () => {
  await upsertAuthors(db, [{ openLibraryKey: 'OL1A', name: 'R. C. Martin', topWork: null }]);

  await upsertAuthors(db, [
    { openLibraryKey: 'OL1A', name: 'Robert C. Martin', topWork: 'Clean Code' },
    { openLibraryKey: 'OL2A', name: 'Kent Beck', topWork: 'Extreme programming explained' },
  ]);

  expect(await authorsInTheCatalog()).toEqual([
    { openLibraryKey: 'OL1A', name: 'Robert C. Martin', topWork: 'Clean Code' },
    { openLibraryKey: 'OL2A', name: 'Kent Beck', topWork: 'Extreme programming explained' },
  ]);
});

test('loads every author of the seed file, and keeps one row each when run again', async () => {
  await seed(db);
  const loaded = await countAuthors();

  await seed(db);

  expect(loaded).toBeGreaterThan(10_000);
  expect(await countAuthors()).toBe(loaded);
});
