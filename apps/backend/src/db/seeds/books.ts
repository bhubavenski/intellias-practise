import fs from 'node:fs/promises';
import { sql, type Kysely, type Transaction } from 'kysely';
import { searchTextOf } from '../../features/book/book.schemas.ts';
import type { DB } from '../generated/schema.generated.ts';
import type { SeedBook } from '../scripts/open-library-books.ts';
import { insertTags } from './tags.ts';

const BOOKS_FILE = new URL('../generated/open-library-books.generated.json', import.meta.url);

/** Keeps a query's parameters under Postgres's limit of 65,535. */
const BATCH_SIZE = 1000;

export async function seed(db: Kysely<DB>): Promise<void> {
  const books: SeedBook[] = JSON.parse(await fs.readFile(BOOKS_FILE, 'utf8'));
  await upsertBooks(db, books);
}

/**
 * Adds the books whose key is new, updates the others, and gives each book the tags of the seed
 * only, adding the tags that don't exist yet.
 */
export async function upsertBooks(db: Kysely<DB>, books: SeedBook[]): Promise<void> {
  await insertTags(db, [...new Set(books.flatMap((book) => book.tagNames))]);

  for (let start = 0; start < books.length; start += BATCH_SIZE) {
    const batch = books.slice(start, start + BATCH_SIZE);
    await db.transaction().execute(async (trx) => {
      await trx
        .insertInto('book')
        .values(batch.map(toBookRow))
        .onConflict((conflict) =>
          conflict.column('openLibraryKey').doUpdateSet((eb) => ({
            title: eb.ref('excluded.title'),
            authorNames: eb.ref('excluded.authorNames'),
            firstPublishYear: eb.ref('excluded.firstPublishYear'),
            coverId: eb.ref('excluded.coverId'),
            area: eb.ref('excluded.area'),
            searchText: eb.ref('excluded.searchText'),
          }))
        )
        .execute();
      await replaceTags(trx, batch);
    });
  }
}

function toBookRow({ tagNames: _tagNames, ...book }: SeedBook) {
  return { ...book, searchText: searchTextOf(book) };
}

/** A tag name finds its tag as the tag repo does, by the table's normalizedName. */
async function replaceTags(trx: Transaction<DB>, books: SeedBook[]): Promise<void> {
  const keys = books.map((book) => book.openLibraryKey);
  const pairs = books.flatMap((book) =>
    book.tagNames.map((name) => ({ key: book.openLibraryKey, name }))
  );

  await trx
    .deleteFrom('book_tag_xref')
    .where('bookId', 'in', trx.selectFrom('book').select('id').where('openLibraryKey', 'in', keys))
    .execute();
  await sql`insert into book_tag_xref ("bookId", "tagId")
     select book.id, tag.id
     from unnest(${pairs.map((pair) => pair.key)}::text[], ${pairs.map((pair) => pair.name)}::text[]) as given(key, name)
     join book on book."openLibraryKey" = given.key
     join tag on tag."normalizedName" = lower(btrim(regexp_replace(given.name, '\\s+', ' ', 'g')))
     on conflict do nothing`.execute(trx);
}
