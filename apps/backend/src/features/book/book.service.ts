import { err, ok, type Result } from 'neverthrow';
import { UNKNOWN_BOOK, type UnknownBook } from './book.errors.ts';
import type { createBookRepo } from './book.repo.ts';
import type { CopiedBook } from './book.schemas.ts';

export function createBookService(bookRepo: BookRepo) {
  return {
    /** Forwards to bookRepo.saveCopies. */
    async saveBookCopies(books: CopiedBook[]): Promise<Result<void, never>> {
      return bookRepo.saveCopies(books);
    },

    /** The id of the copied book with the key, for a content that's about it. */
    async getBookIdBy(openLibraryKey: string): Promise<Result<number, UnknownBook>> {
      const id = (await bookRepo.findIdByKey(openLibraryKey)).unwrapOr(undefined);
      return id === undefined ? err(UNKNOWN_BOOK) : ok(id);
    },
  };
}

export type BookRepo = Pick<ReturnType<typeof createBookRepo>, 'saveCopies' | 'findIdByKey'>;

export type BookService = ReturnType<typeof createBookService>;
