import { expect, test } from 'vitest';
import { db } from '../db.ts';
import type { SeedBook } from '../scripts/open-library-books.ts';
import { seed, upsertBooks } from '../seeds/books.ts';
import { insertTags } from '../seeds/tags.ts';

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

async function countBooks(): Promise<number> {
  const row = await db
    .selectFrom('book')
    .select((eb) => eb.fn.countAll<string>().as('count'))
    .executeTakeFirstOrThrow();
  return Number(row.count);
}

async function countBookTags(): Promise<number> {
  const row = await db
    .selectFrom('book_tag_xref')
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
  await upsertBooks(db, [makeSeedBook({ title: 'Clean code', tagNames: ['Agile', 'Java'] })]);

  await upsertBooks(db, [
    makeSeedBook({ title: 'Clean Code', tagNames: ['Clean code', 'Java'] }),
  ]);

  const [book] = await db.selectFrom('book').select(['title', 'searchText']).execute();
  expect(book).toEqual({ title: 'Clean Code', searchText: 'clean code robert c. martin' });
  expect(await tagNamesOf('OL1W')).toEqual(['Clean code', 'Java']);
});

test("gives a book a tag that a user wrote differently, keeping the user's spelling", async () => {
  await insertTags(db, ['domain-driven DESIGN']);

  await upsertBooks(db, [makeSeedBook({ tagNames: ['Domain-driven design'] })]);

  expect(await tagNamesOf('OL1W')).toEqual(['domain-driven DESIGN']);
});

test('loads every book of the seed file with its tags, and keeps one row each when run again', async () => {
  await seed(db);
  const books = await countBooks();
  const bookTags = await countBookTags();

  await seed(db);

  expect(books).toBeGreaterThan(1000);
  expect(await countBooks()).toBe(books);
  expect(await countBookTags()).toBe(bookTags);
});
