import { sql } from 'kysely';
import { BaseRepo, escapeLike } from '../../lib/repo/index.ts';
import type { Tag } from '../tag/index.ts';
import type { BookArea, BookFilters, CatalogBook } from './book.schemas.ts';

const CATALOG_COLUMNS = [
  'book.openLibraryKey',
  'book.title',
  'book.authorNames',
  'book.firstPublishYear',
  'book.coverId',
  'book.area',
] as const;

type StoredBook = CatalogBook & { id: number };

class BookRepo extends BaseRepo<'book'> {
  constructor() {
    super('book');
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

  findByKey(openLibraryKey: string) {
    return this.read<StoredBook | undefined>(async () => {
      const found = await this.db
        .selectFrom('book')
        .select(['book.id', ...CATALOG_COLUMNS])
        .where('openLibraryKey', '=', openLibraryKey)
        .executeTakeFirst();
      return found && { ...found, area: found.area as BookArea };
    });
  }

  /** The book's tags, by name. */
  findTags(bookId: number) {
    return this.read<Tag[]>(() =>
      this.db
        .selectFrom('book_tag_xref')
        .innerJoin('tag', 'tag.id', 'book_tag_xref.tagId')
        .select(['tag.id', 'tag.name'])
        .where('book_tag_xref.bookId', '=', bookId)
        .orderBy('tag.normalizedName')
        .execute()
    );
  }

  /**
   * The books that match every filter given. `query` is normalized as searchQuerySchema leaves it;
   * a book matches it when its title or authors contain it, or when pg_trgm finds it close to a
   * part of them (`<%`), and the closest come first. Without a query, the books come by title.
   */
  search({ query, area, tagId }: BookFilters, limit: number) {
    return this.read<CatalogBook[]>(async () => {
      let select = this.db.selectFrom('book').select(CATALOG_COLUMNS);

      if (area !== undefined) select = select.where('book.area', '=', area);
      if (tagId !== undefined) {
        select = select.where((eb) =>
          eb.exists(
            eb
              .selectFrom('book_tag_xref')
              .whereRef('book_tag_xref.bookId', '=', 'book.id')
              .where('book_tag_xref.tagId', '=', tagId)
          )
        );
      }
      if (query !== undefined) {
        const contains = `%${escapeLike(query)}%`;
        const startsWith = `${escapeLike(query)}%`;
        select = select
          .where((eb) =>
            eb.or([
              eb('book.searchText', 'like', contains),
              sql<boolean>`${query} <% book."searchText"`,
            ])
          )
          .orderBy(sql`lower(book.title) = ${query}`, 'desc')
          .orderBy(sql`lower(book.title) like ${startsWith}`, 'desc')
          .orderBy(sql`word_similarity(${query}, book."searchText")`, 'desc');
      }

      const books = await select.orderBy('book.title').orderBy('book.id').limit(limit).execute();
      return books.map((book) => ({ ...book, area: book.area as BookArea }));
    });
  }
}

export const bookRepo = new BookRepo();
