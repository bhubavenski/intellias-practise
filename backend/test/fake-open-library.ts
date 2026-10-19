import { err, ok } from 'neverthrow';
import type { CatalogBook, OpenLibrary } from '../src/features/book/index.ts';

export type FakeOpenLibrary = OpenLibrary & {
  /** The works it has, which every search finds. */
  books: CatalogBook[];
  /** While true, it answers as when Open Library can't be reached. */
  isDown: boolean;
};

/** Open Library's catalog, without the network. */
export function createFakeOpenLibrary(books: CatalogBook[] = []): FakeOpenLibrary {
  const fake: FakeOpenLibrary = {
    books,
    isDown: false,
    async searchBooks(_query, limit) {
      if (fake.isDown) return err({ type: 'OPEN_LIBRARY_UNAVAILABLE' });
      return ok(fake.books.slice(0, limit));
    },
    async findBook(key) {
      if (fake.isDown) return err({ type: 'OPEN_LIBRARY_UNAVAILABLE' });
      return ok(fake.books.find((book) => book.openLibraryKey === key));
    },
  };
  return fake;
}
