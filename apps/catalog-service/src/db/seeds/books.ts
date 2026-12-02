import fs from 'node:fs/promises';
import type { Kysely, Transaction } from 'kysely';
import { CONFIG } from '../../config.ts';
import {
  createBackendClient,
  type BackendClient,
  type Tag,
} from '../../features/backend-client/index.ts';
import { searchTextOf } from '../../features/book/book.schemas.ts';
import type { DB } from '../generated/schema.generated.ts';
import type { SeedBook } from '../scripts/open-library-books.ts';

const BOOKS_FILE = new URL('../generated/open-library-books.generated.json', import.meta.url);

/**
 * Keeps a query's parameters under Postgres's limit of 65,535, and a request under the backend's
 * limit of 1000 books or tag names.
 */
const BATCH_SIZE = 1000;

export async function seed(db: Kysely<DB>): Promise<void> {
  const backendClient = createBackendClient({
    baseUrl: CONFIG.BACKEND_URL,
    timeoutMs: CONFIG.BACKEND_TIMEOUT_MS,
  });
  const books: SeedBook[] = JSON.parse(await fs.readFile(BOOKS_FILE, 'utf8'));
  await upsertBooks(db, backendClient, books);
}

/**
 * Adds the books whose key is new, updates the others, and gives each book the tags of the seed
 * only. The backend finds or creates the tags, which the catalog copies with the backend's ids.
 * Each batch of books is then saved in the backend's copy, with the catalog's ids, which the posts
 * point to.
 */
export async function upsertBooks(
  db: Kysely<DB>,
  backendClient: Pick<BackendClient, 'findOrCreateTags' | 'saveBookCopies'>,
  books: SeedBook[]
): Promise<void> {
  const tagNames = [...new Set(books.flatMap((book) => book.tagNames))];
  const tagIds = await copyTags(db, backendClient, tagNames);

  for (let start = 0; start < books.length; start += BATCH_SIZE) {
    const batch = books.slice(start, start + BATCH_SIZE);
    const saved = await db.transaction().execute(async (trx) => {
      const rows = await trx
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
        .returning([
          'id',
          'openLibraryKey',
          'title',
          'authorNames',
          'firstPublishYear',
          'coverId',
          'area',
        ])
        .execute();
      await replaceTags(trx, rows, batch, tagIds);
      return rows;
    });

    const copied = await backendClient.saveBookCopies(saved);
    if (copied.isErr()) {
      throw new Error(
        "Could not save the books in the backend's copy: the backend does not answer"
      );
    }
  }
}

/** Copies the backend's tags of the names, and answers their ids by their normalized names. */
async function copyTags(
  db: Kysely<DB>,
  backendClient: Pick<BackendClient, 'findOrCreateTags'>,
  names: string[]
): Promise<Map<string, number>> {
  const tags: Tag[] = [];
  for (let start = 0; start < names.length; start += BATCH_SIZE) {
    const found = await backendClient.findOrCreateTags(names.slice(start, start + BATCH_SIZE));
    if (found.isErr()) {
      throw new Error("Could not find the books' tags: the backend does not answer");
    }
    tags.push(...found.value);
  }

  if (tags.length > 0) {
    await db
      .insertInto('tag')
      .values(tags.map((tag) => ({ id: tag.id, name: tag.name })))
      .onConflict((conflict) =>
        conflict.column('id').doUpdateSet((eb) => ({ name: eb.ref('excluded.name') }))
      )
      .execute();
  }
  return new Map(tags.map((tag) => [normalizeTagName(tag.name), tag.id]));
}

function toBookRow({ tagNames: _tagNames, ...book }: SeedBook) {
  return { ...book, searchText: searchTextOf(book) };
}

async function replaceTags(
  trx: Transaction<DB>,
  rows: { id: number; openLibraryKey: string }[],
  books: SeedBook[],
  tagIds: Map<string, number>
): Promise<void> {
  const bookIds = new Map(rows.map((row) => [row.openLibraryKey, row.id]));
  const links = books.flatMap((book) => {
    const bookId = bookIds.get(book.openLibraryKey);
    if (bookId === undefined) {
      throw new Error(`Book ${book.openLibraryKey} is gone right after it was saved`);
    }
    return book.tagNames.map((name) => ({ bookId, tagId: tagIdOf(tagIds, name) }));
  });

  await trx.deleteFrom('book_tag_xref').where('bookId', 'in', [...bookIds.values()]).execute();
  if (links.length > 0) {
    await trx
      .insertInto('book_tag_xref')
      .values(links)
      .onConflict((conflict) => conflict.doNothing())
      .execute();
  }
}

function tagIdOf(tagIds: Map<string, number>, name: string): number {
  const tagId = tagIds.get(normalizeTagName(name));
  if (tagId === undefined) throw new Error(`The backend answered no tag for "${name}"`);
  return tagId;
}

/** The form that the backend's tags are unique in: trimmed, lowercased, whitespace collapsed. */
function normalizeTagName(name: string): string {
  return name.replace(/\s+/g, ' ').trim().toLowerCase();
}
