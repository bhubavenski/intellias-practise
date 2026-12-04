import fs from 'node:fs/promises';
import { errAsync } from 'neverthrow';
import { beforeEach, expect, test, vi } from 'vitest';
import {
  createFakeCoreServiceClient,
  type FakeCoreServiceClient,
} from '../../../test/fake-core-service-client.ts';
import {
  CORE_SERVICE_UNAVAILABLE,
} from '../../features/core-service-client/core-service-client.errors.ts';
import { db } from '../db.ts';
import type { SeedAuthor } from '../scripts/open-library-authors.ts';
import { upsertAuthors } from '../seeds/authors.ts';

const AUTHORS_FILE = new URL('../generated/open-library-authors.generated.json', import.meta.url);

let coreServiceClient: FakeCoreServiceClient;

beforeEach(() => {
  coreServiceClient = createFakeCoreServiceClient();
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
  await upsertAuthors(db, coreServiceClient, [
    { openLibraryKey: 'OL1A', name: 'R. C. Martin', topWork: null },
  ]);

  await upsertAuthors(db, coreServiceClient, [
    { openLibraryKey: 'OL1A', name: 'Robert C. Martin', topWork: 'Clean Code' },
    { openLibraryKey: 'OL2A', name: 'Kent Beck', topWork: 'Extreme programming explained' },
  ]);

  expect(await authorsInTheCatalog()).toEqual([
    { openLibraryKey: 'OL1A', name: 'Robert C. Martin', topWork: 'Clean Code' },
    { openLibraryKey: 'OL2A', name: 'Kent Beck', topWork: 'Extreme programming explained' },
  ]);
});

test("stops with an error when core-service doesn't answer for the copies of the authors", async () => {
  vi.spyOn(coreServiceClient, 'saveAuthorCopies').mockReturnValue(
    errAsync(CORE_SERVICE_UNAVAILABLE)
  );

  await expect(
    upsertAuthors(db, coreServiceClient, [
      { openLibraryKey: 'OL1A', name: 'Robert C. Martin', topWork: 'Clean Code' },
    ])
  ).rejects.toThrow(
    "Could not save the authors in core-service's copy: core-service does not answer"
  );
});

test("saves the authors in core-service's copy with the catalog's ids", async () => {
  await upsertAuthors(db, coreServiceClient, [
    { openLibraryKey: 'OL1A', name: 'Robert C. Martin', topWork: 'Clean Code' },
  ]);

  const stored = await db.selectFrom('author').selectAll().execute();
  expect(coreServiceClient.savedAuthors).toEqual(stored);
});

test('loads every author of the seed file, and keeps one row each when run again', async () => {
  const authors: SeedAuthor[] = JSON.parse(await fs.readFile(AUTHORS_FILE, 'utf8'));
  await upsertAuthors(db, coreServiceClient, authors);
  const loaded = await countAuthors();

  await upsertAuthors(db, coreServiceClient, authors);

  expect(loaded).toBeGreaterThan(10_000);
  expect(await countAuthors()).toBe(loaded);
});
