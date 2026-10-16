import { afterAll, expect, test } from 'vitest';
import { createTestKnex } from '../../../test/knex.js';
import { CONFIG } from '../../config.js';
import { seed, upsertAuthors } from '../seeds/authors.ts';

const knex = createTestKnex(CONFIG);

afterAll(async () => {
  await knex.destroy();
});

async function countAuthors(): Promise<number> {
  const row = await knex('author').count({ count: '*' }).first();
  return Number(row?.count);
}

async function authorsInTheCatalog() {
  return knex('author').select('openLibraryKey', 'name', 'topWork').orderBy('openLibraryKey');
}

test('updates an author whose key is in the catalog, and adds the new ones', async () => {
  await upsertAuthors(knex, [{ openLibraryKey: 'OL1A', name: 'R. C. Martin', topWork: null }]);

  await upsertAuthors(knex, [
    { openLibraryKey: 'OL1A', name: 'Robert C. Martin', topWork: 'Clean Code' },
    { openLibraryKey: 'OL2A', name: 'Kent Beck', topWork: 'Extreme programming explained' },
  ]);

  expect(await authorsInTheCatalog()).toEqual([
    { openLibraryKey: 'OL1A', name: 'Robert C. Martin', topWork: 'Clean Code' },
    { openLibraryKey: 'OL2A', name: 'Kent Beck', topWork: 'Extreme programming explained' },
  ]);
});

test('loads every author of the seed file, and keeps one row each when run again', async () => {
  await seed(knex);
  const loaded = await countAuthors();

  await seed(knex);

  expect(loaded).toBeGreaterThan(10_000);
  expect(await countAuthors()).toBe(loaded);
});
