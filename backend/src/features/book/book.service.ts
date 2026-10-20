import { err, ok, type Result } from 'neverthrow';
import type { bookRepo } from './book.repo.ts';
import { toBook, type Book, type BookDetails, type BookFilters } from './book.schemas.ts';

export type UnknownBook = { type: 'UNKNOWN_BOOK' };

export type BookNotFound = { type: 'BOOK_NOT_FOUND' };

export type BookDeps = {
  bookRepo: Pick<typeof bookRepo, 'findIdByKey' | 'findByKey' | 'findTags' | 'search'>;
};

export function createBookService({ bookRepo }: BookDeps) {
  return {
    async searchBooks(filters: BookFilters, limit: number): Promise<Result<Book[], never>> {
      const found = await bookRepo.search(filters, limit);
      return found.map((books) => books.map(toBook));
    },

    async getBook(openLibraryKey: string): Promise<Result<BookDetails, BookNotFound>> {
      const book = (await bookRepo.findByKey(openLibraryKey)).unwrapOr(undefined);
      if (book === undefined) return err({ type: 'BOOK_NOT_FOUND' });

      const tags = (await bookRepo.findTags(book.id)).unwrapOr([]);
      const { id: _id, ...catalogBook } = book;
      return ok({ ...toBook(catalogBook), tags });
    },

    /** The id of the catalog's book with the key, for a content that's about it. */
    async findBookId(openLibraryKey: string): Promise<Result<number, UnknownBook>> {
      const id = (await bookRepo.findIdByKey(openLibraryKey)).unwrapOr(undefined);
      return id === undefined ? err({ type: 'UNKNOWN_BOOK' }) : ok(id);
    },
  };
}

export type BookService = ReturnType<typeof createBookService>;
