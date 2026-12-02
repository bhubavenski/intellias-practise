import fs from 'node:fs/promises';
import { beforeEach, expect, test } from 'vitest';
import {
  createFakeCoreServiceClient,
  type FakeCoreServiceClient,
} from '../../../test/fake-core-service-client.ts';
import { db } from '../db.ts';
import type { SeedBook } from '../scripts/open-library-books.ts';
import { upsertBooks } from '../seeds/books.ts';

const BOOKS_FILE = new URL('../generated/open-library-books.generated.json', import.meta.url);

let coreServiceClient: FakeCoreServiceClient;

beforeEach(() => {
  coreServiceClient = createFakeCoreServiceClient();
});

function makeSeedBook(fields: Partial<SeedBook>): SeedBook {
  return {
    openLibraryKey: 'OL1W',
    title: 'Clean Code',
    authorNames: ['Robert C. Martin'],
    firstPublishYear: 2008,
    coverId: null,
    area: 'architecture',
    tagNames: [],
    ...fields,
  };
}

async function countRows(table: 'book' | 'book_tag_xref'): Promise<number> {
  const row = await db
    .selectFrom(table)
    .select((eb) => eb.fn.countAll<string>().as('count'))
    .executeTakeFirstOrThrow();
  return Number(row.count);
}

async function tagNamesOf(openLibraryKey: string): Promise<string[]> {
  const rows = await db
    .selectFrom('book_tag_xref')
    .innerJoin('book', 'book.id', 'book_tag_xref.bookId')
    .innerJoin('tag', 'tag.id', 'book_tag_xref.tagId')
    .where('book.openLibraryKey', '=', openLibraryKey)
    .orderBy('tag.name')
    .select('tag.name')
    .execute();
  return rows.map((row) => row.name);
}

test('updates a book whose key is in the catalog, and replaces its tags with the new ones', async () => {
  await upsertBooks(db, coreServiceClient, [
    makeSeedBook({ title: 'Clean code', tagNames: ['Agile', 'Java'] }),
  ]);

  await upsertBooks(db, coreServiceClient, [
    makeSeedBook({ title: 'Clean Code', tagNames: ['Clean code', 'Java'] }),
  ]);

  const [book] = await db.selectFrom('book').select(['title', 'searchText']).execute();
  expect(book).toEqual({ title: 'Clean Code', searchText: 'clean code robert c. martin' });
  expect(await tagNamesOf('OL1W')).toEqual(['Clean code', 'Java']);
});

test("gives a book core-service's tag that a user wrote differently, keeping the user's spelling", async () => {
  await coreServiceClient.findOrCreateTags(['domain-driven DESIGN']);

  await upsertBooks(db, coreServiceClient, [makeSeedBook({ tagNames: ['Domain-driven design'] })]);

  expect(await tagNamesOf('OL1W')).toEqual(['domain-driven DESIGN']);
});

test("saves the books in core-service's copy with the catalog's ids", async () => {
  await upsertBooks(db, coreServiceClient, [makeSeedBook({ tagNames: ['Java'] })]);

  const [stored] = await db.selectFrom('book').select('id').execute();
  expect(coreServiceClient.savedBooks).toEqual([
    {
      id: stored!.id,
      openLibraryKey: 'OL1W',
      title: 'Clean Code',
      authorNames: ['Robert C. Martin'],
      firstPublishYear: 2008,
      coverId: null,
      area: 'architecture',
    },
  ]);
});

test('loads every book of the seed file with its tags, and keeps one row each when run again', async () => {
  const books: SeedBook[] = JSON.parse(await fs.readFile(BOOKS_FILE, 'utf8'));
  await upsertBooks(db, coreServiceClient, books);
  const bookCount = await countRows('book');
  const bookTagCount = await countRows('book_tag_xref');

  await upsertBooks(db, coreServiceClient, books);

  expect(bookCount).toBeGreaterThan(1000);
  expect(await countRows('book')).toBe(bookCount);
  expect(await countRows('book_tag_xref')).toBe(bookTagCount);
});
