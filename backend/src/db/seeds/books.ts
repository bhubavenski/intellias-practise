import fs from 'node:fs/promises';
import type { Knex } from 'knex';
import { searchTextOf } from '../../features/book/book.schemas.ts';
import type { SeedBook } from '../scripts/open-library-books.ts';
import { insertTags } from './tags.ts';

const BOOKS_FILE = new URL('../generated/open-library-books.generated.json', import.meta.url);

/** Keeps a query's parameters under Postgres's limit of 65,535. */
const BATCH_SIZE = 1000;

export async function seed(knex: Knex): Promise<void> {
  const books: SeedBook[] = JSON.parse(await fs.readFile(BOOKS_FILE, 'utf8'));
  await upsertBooks(knex, books);
}

/**
 * Adds the books whose key is new, updates the others, and gives each book the tags of the seed
 * only, adding the tags that don't exist yet.
 */
export async function upsertBooks(knex: Knex, books: SeedBook[]): Promise<void> {
  await insertTags(knex, [...new Set(books.flatMap((book) => book.tagNames))]);

  for (let start = 0; start < books.length; start += BATCH_SIZE) {
    const batch = books.slice(start, start + BATCH_SIZE);
    await knex.transaction(async (trx) => {
      await trx('book')
        .insert(batch.map(toBookRow))
        .onConflict('openLibraryKey')
        .merge(['title', 'authorNames', 'firstPublishYear', 'coverId', 'area', 'searchText']);
      await replaceTags(trx, batch);
    });
  }
}

function toBookRow({ tagNames: _tagNames, ...book }: SeedBook) {
  return { ...book, searchText: searchTextOf(book) };
}

/** A tag name finds its tag as the tag repo does, by the table's normalizedName. */
async function replaceTags(trx: Knex.Transaction, books: SeedBook[]): Promise<void> {
  const keys = books.map((book) => book.openLibraryKey);
  const pairs = books.flatMap((book) =>
    book.tagNames.map((name) => ({ key: book.openLibraryKey, name }))
  );

  await trx('book_tag_xref')
    .whereIn('bookId', trx('book').select('id').whereIn('openLibraryKey', keys))
    .delete();
  await trx.raw(
    `insert into book_tag_xref ("bookId", "tagId")
     select book.id, tag.id
     from unnest(?::text[], ?::text[]) as given(key, name)
     join book on book."openLibraryKey" = given.key
     join tag on tag."normalizedName" = lower(btrim(regexp_replace(given.name, '\\s+', ' ', 'g')))
     on conflict do nothing`,
    [pairs.map((pair) => pair.key), pairs.map((pair) => pair.name)]
  );
}
