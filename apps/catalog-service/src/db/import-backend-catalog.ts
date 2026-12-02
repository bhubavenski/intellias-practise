import { sql, type InsertObject, type Kysely } from 'kysely';
import type { BookArea } from '../features/book/book-area.ts';
import type { DB } from './generated/schema.generated.ts';

/** Keeps a query's parameters under Postgres's limit of 65,535. */
const BATCH_SIZE = 1000;

/**
 * Copies the catalog that the backend kept, before catalog-service took it over, into
 * catalog-service's database, with the backend's ids: the authors, the books, the tags that the
 * books have, the reviews and the users who wrote them. It copies nothing from a backend database
 * without the `book_review` table, which a new database doesn't have yet and the migration that
 * hands the catalog over drops. A row that catalog-service has already is kept. The backend's
 * tables are in `backendSchema`, `public` unless a test puts them elsewhere.
 *
 * @example
 * await importBackendCatalog(backendDb, db);
 * // the first time:
 * // { authors: 12056, books: 2017, tags: 61, bookTags: 4410, users: 16, reviews: 512 }
 * // when it runs again:
 * // { authors: 0, books: 0, tags: 0, bookTags: 0, users: 0, reviews: 0 }
 */
export async function importBackendCatalog(
  backendDb: Kysely<BackendDb>,
  catalogDb: Kysely<DB>,
  backendSchema = 'public'
): Promise<ImportSummary> {
  const summary: ImportSummary = {
    authors: 0,
    books: 0,
    tags: 0,
    bookTags: 0,
    users: 0,
    reviews: 0,
  };
  const found = await sql<{ table: string | null }>`
    select to_regclass(${`${backendSchema}.book_review`})::text as table
  `.execute(backendDb);
  if (found.rows[0]?.table === null) return summary;

  const authors = await backendDb.selectFrom('author').selectAll().orderBy('id').execute();
  const books = await backendDb.selectFrom('book').selectAll().orderBy('id').execute();
  const tags = await backendDb
    .selectFrom('tag')
    .select(['tag.id', 'tag.name'])
    .where('tag.id', 'in', backendDb.selectFrom('book_tag_xref').select('tagId'))
    .orderBy('tag.id')
    .execute();
  const bookTags = await backendDb.selectFrom('book_tag_xref').selectAll().execute();
  const users = await backendDb
    .selectFrom('user')
    .leftJoin('image as avatar', 'avatar.id', 'user.avatarImageId')
    .select([
      'user.id',
      'user.name',
      'avatar.id as avatarImageId',
      'avatar.width as avatarWidth',
      'avatar.height as avatarHeight',
    ])
    .where('user.id', 'in', backendDb.selectFrom('book_review').select('userId'))
    .orderBy('user.id')
    .execute();
  const reviews = await backendDb.selectFrom('book_review').selectAll().orderBy('id').execute();

  await catalogDb.transaction().execute(async (trx) => {
    summary.authors = await insertNew(trx, 'author', authors);
    summary.books = await insertNew(trx, 'book', books);
    summary.tags = await insertNew(trx, 'tag', tags);
    summary.bookTags = await insertNew(trx, 'book_tag_xref', bookTags);
    summary.users = await insertNew(trx, 'user', users);
    summary.reviews = await insertNew(trx, 'book_review', reviews);

    // The ids came with the rows, so the sequences start after them.
    for (const table of ['author', 'book', 'book_review'] as const) {
      await sql`
        select setval(
          pg_get_serial_sequence(${table}, 'id'),
          coalesce(max(id), 1),
          max(id) is not null
        ) from ${sql.table(table)}
      `.execute(trx);
    }
  });
  return summary;
}

/** Inserts the rows that the table doesn't have, by any of its keys, and answers how many. */
async function insertNew<Table extends keyof DB>(
  trx: Kysely<DB>,
  table: Table,
  rows: InsertObject<DB, Table>[]
): Promise<number> {
  let insertedCount = 0;
  for (let start = 0; start < rows.length; start += BATCH_SIZE) {
    const inserted = await trx
      .insertInto(table)
      .values(rows.slice(start, start + BATCH_SIZE))
      .onConflict((conflict) => conflict.doNothing())
      .executeTakeFirst();
    insertedCount += Number(inserted.numInsertedOrUpdatedRows ?? 0n);
  }
  return insertedCount;
}

/** The columns of the backend's tables that the catalog's rows take. */
export type BackendDb = {
  author: { id: number; openLibraryKey: string; name: string; topWork: string | null };
  book: {
    id: number;
    openLibraryKey: string;
    title: string;
    authorNames: string[];
    firstPublishYear: number | null;
    coverId: number | null;
    area: BookArea;
    searchText: string;
  };
  tag: { id: number; name: string };
  book_tag_xref: { bookId: number; tagId: number };
  user: { id: number; name: string; avatarImageId: string | null };
  image: { id: string; width: number; height: number };
  book_review: {
    id: number;
    userId: number;
    bookId: number;
    overall: number;
    difficulty: number | null;
    depth: number | null;
    relevance: number | null;
    applicability: number | null;
    timeliness: number | null;
    text: string;
    createdAt: Date;
    updatedAt: Date;
  };
};

/** How many rows of each table the import added. */
export type ImportSummary = {
  authors: number;
  books: number;
  tags: number;
  bookTags: number;
  users: number;
  reviews: number;
};
