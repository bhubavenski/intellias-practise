import fs from 'node:fs/promises';
import { beforeEach, expect, test } from 'vitest';
import {
  createFakeBackendClient,
  type FakeBackendClient,
} from '../../../test/fake-backend-client.ts';
import { db } from '../db.ts';
import type { SeedAuthor } from '../scripts/open-library-authors.ts';
import { upsertAuthors } from '../seeds/authors.ts';

const AUTHORS_FILE = new URL('../generated/open-library-authors.generated.json', import.meta.url);

let backendClient: FakeBackendClient;

beforeEach(() => {
  backendClient = createFakeBackendClient();
});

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
  await upsertAuthors(db, backendClient, [
    { openLibraryKey: 'OL1A', name: 'R. C. Martin', topWork: null },
  ]);

  await upsertAuthors(db, backendClient, [
    { openLibraryKey: 'OL1A', name: 'Robert C. Martin', topWork: 'Clean Code' },
    { openLibraryKey: 'OL2A', name: 'Kent Beck', topWork: 'Extreme programming explained' },
  ]);

  expect(await authorsInTheCatalog()).toEqual([
    { openLibraryKey: 'OL1A', name: 'Robert C. Martin', topWork: 'Clean Code' },
    { openLibraryKey: 'OL2A', name: 'Kent Beck', topWork: 'Extreme programming explained' },
  ]);
});

test("saves the authors in the backend's copy with the catalog's ids", async () => {
  await upsertAuthors(db, backendClient, [
    { openLibraryKey: 'OL1A', name: 'Robert C. Martin', topWork: 'Clean Code' },
  ]);

  const stored = await db.selectFrom('author').selectAll().execute();
  expect(backendClient.savedAuthors).toEqual(stored);
});

test('loads every author of the seed file, and keeps one row each when run again', async () => {
  const authors: SeedAuthor[] = JSON.parse(await fs.readFile(AUTHORS_FILE, 'utf8'));
  await upsertAuthors(db, backendClient, authors);
  const loaded = await countAuthors();

  await upsertAuthors(db, backendClient, authors);

  expect(loaded).toBeGreaterThan(10_000);
  expect(await countAuthors()).toBe(loaded);
});
