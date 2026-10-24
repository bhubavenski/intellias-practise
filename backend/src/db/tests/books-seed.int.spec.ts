import { afterAll, expect, test } from 'vitest';
import { createTestKnex } from '../../../test/knex.ts';
import { CONFIG } from '../../config.ts';
import type { SeedBook } from '../scripts/open-library-books.ts';
import { seed, upsertBooks } from '../seeds/books.ts';
import { insertTags } from '../seeds/tags.ts';

const knex = createTestKnex(CONFIG);

afterAll(async () => {
  await knex.destroy();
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

async function countRows(table: string): Promise<number> {
  const row = await knex(table).count({ count: '*' }).first();
  return Number(row?.count);
}

async function tagNamesOf(openLibraryKey: string): Promise<string[]> {
  const rows: { name: string }[] = await knex('book_tag_xref')
    .join('book', 'book.id', 'book_tag_xref.bookId')
    .join('tag', 'tag.id', 'book_tag_xref.tagId')
    .where('book.openLibraryKey', openLibraryKey)
    .orderBy('tag.name')
    .select('tag.name');
  return rows.map((row) => row.name);
}

test('updates a book whose key is in the catalog, and replaces its tags with the new ones', async () => {
  await upsertBooks(knex, [makeSeedBook({ title: 'Clean code', tagNames: ['Agile', 'Java'] })]);

  await upsertBooks(knex, [
    makeSeedBook({ title: 'Clean Code', tagNames: ['Clean code', 'Java'] }),
  ]);

  const [book] = await knex('book').select('title', 'searchText');
  expect(book).toEqual({ title: 'Clean Code', searchText: 'clean code robert c. martin' });
  expect(await tagNamesOf('OL1W')).toEqual(['Clean code', 'Java']);
});

test("gives a book a tag that a user wrote differently, keeping the user's spelling", async () => {
  await insertTags(knex, ['domain-driven DESIGN']);

  await upsertBooks(knex, [makeSeedBook({ tagNames: ['Domain-driven design'] })]);

  expect(await tagNamesOf('OL1W')).toEqual(['domain-driven DESIGN']);
});

test('loads every book of the seed file with its tags, and keeps one row each when run again', async () => {
  await seed(knex);
  const books = await countRows('book');
  const bookTags = await countRows('book_tag_xref');

  await seed(knex);

  expect(books).toBeGreaterThan(1000);
  expect(await countRows('book')).toBe(books);
  expect(await countRows('book_tag_xref')).toBe(bookTags);
});
