import { sql } from 'kysely';
import { BaseRepo, escapeLike } from '../../lib/repo/index.ts';
import type { CatalogBook } from './book.schemas.ts';

const CATALOG_COLUMNS = [
  'openLibraryKey',
  'title',
  'authorNames',
  'firstPublishYear',
  'coverId',
] as const;

class BookRepo extends BaseRepo<'book'> {
  constructor() {
    super('book');
  }

  /** Adds the book, or refreshes the stored one with the same key. Answers its id. */
  async upsert(book: CatalogBook) {
    const row = { ...book, searchText: searchTextOf(book) };

    const upserted = await this.write(() =>
      this.db
        .insertInto('book')
        .values(row)
        .onConflict((conflict) =>
          conflict.column('openLibraryKey').doUpdateSet({
            title: row.title,
            authorNames: row.authorNames,
            firstPublishYear: row.firstPublishYear,
            coverId: row.coverId,
            searchText: row.searchText,
          })
        )
        .returning('id')
        .executeTakeFirstOrThrow()
    );
    return upserted.map(({ id }) => id);
  }

  findIdByKey(openLibraryKey: string) {
    return this.read(async () => {
      const found = await this.db
        .selectFrom('book')
        .select('id')
        .where('openLibraryKey', '=', openLibraryKey)
        .executeTakeFirst();
      return found?.id;
    });
  }

  /**
   * `query` is normalized as searchQuerySchema leaves it. A book matches when its title or authors
   * contain the query, or when pg_trgm finds the query close to a part of them (`<%`).
   */
  search(query: string, limit: number) {
    const contains = `%${escapeLike(query)}%`;
    const startsWith = `${escapeLike(query)}%`;

    return this.read<CatalogBook[]>(() =>
      this.db
        .selectFrom('book')
        .select(CATALOG_COLUMNS)
        .where((eb) =>
          eb.or([eb('searchText', 'like', contains), sql<boolean>`${query} <% book."searchText"`])
        )
        .orderBy(sql`lower(book.title) = ${query}`, 'desc')
        .orderBy(sql`lower(book.title) like ${startsWith}`, 'desc')
        .orderBy(sql`word_similarity(${query}, book."searchText")`, 'desc')
        .orderBy('title')
        .orderBy('id')
        .limit(limit)
        .execute()
    );
  }
}

export const bookRepo = new BookRepo();

/** The title and the authors, lowercased and with their runs of whitespace collapsed. */
function searchTextOf({ title, authorNames }: CatalogBook): string {
  return [title, ...authorNames].join(' ').replace(/\s+/g, ' ').trim().toLowerCase();
}
