import { err, ok, type Result } from 'neverthrow';
import { getCurrentLogger } from '../../lib/middleware/global-logger.ts';
import type { bookRepo } from './book.repo.ts';
import { toBook, type Book, type CatalogBook } from './book.schemas.ts';
import type { OpenLibrary } from './open-library.ts';

export type UnknownBook = { type: 'UNKNOWN_BOOK' };

export type BookCatalogUnavailable = { type: 'BOOK_CATALOG_UNAVAILABLE' };

export type BookDeps = {
  bookRepo: Pick<typeof bookRepo, 'upsert' | 'findIdByKey' | 'search'>;
  openLibrary: OpenLibrary;
};

export function createBookService({ bookRepo, openLibrary }: BookDeps) {
  return {
    /**
     * The stored books first, which match in spite of a typo, then Open Library's, each book once.
     * Without Open Library, the stored ones alone. `query` is normalized as searchQuerySchema
     * leaves it.
     */
    async searchBooks(query: string, limit: number): Promise<Result<Book[], never>> {
      const [stored, fromOpenLibrary] = await Promise.all([
        bookRepo.search(query, limit),
        openLibrary.searchBooks(query, limit),
      ]);
      const storedBooks = stored.unwrapOr([]);

      if (fromOpenLibrary.isErr()) {
        const { logger, logContext } = getCurrentLogger();
        logger.warn('Open Library could not be reached; the search answers the stored books', {
          source: { file: 'book.service.ts' },
          context: { ...logContext, query },
        });
        return ok(storedBooks.map(toBook));
      }

      return ok(mergeByKey(storedBooks, fromOpenLibrary.value, limit).map(toBook));
    },

    /** The id of the stored book with the key, storing it from Open Library the first time. */
    async findOrStoreBook(
      openLibraryKey: string
    ): Promise<Result<number, UnknownBook | BookCatalogUnavailable>> {
      const stored = (await bookRepo.findIdByKey(openLibraryKey)).unwrapOr(undefined);
      if (stored !== undefined) return ok(stored);

      const found = await openLibrary.findBook(openLibraryKey);
      if (found.isErr()) return err({ type: 'BOOK_CATALOG_UNAVAILABLE' });
      if (found.value === undefined) return err({ type: 'UNKNOWN_BOOK' });

      const upserted = await bookRepo.upsert(found.value);
      // The book table's only unique key is the one that the upsert updates on.
      if (upserted.isErr()) {
        throw new Error('A book could not be stored', { cause: upserted.error });
      }
      return ok(upserted.value);
    },
  };
}

export type BookService = ReturnType<typeof createBookService>;

function mergeByKey(first: CatalogBook[], then: CatalogBook[], limit: number): CatalogBook[] {
  const keys = new Set(first.map((book) => book.openLibraryKey));
  const added = then.filter((book) => !keys.has(book.openLibraryKey));
  return [...first, ...added].slice(0, limit);
}
