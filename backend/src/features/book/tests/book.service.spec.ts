import { err, ok } from 'neverthrow';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import type { CatalogBook } from '../book.schemas.ts';
import { createBookService, type BookDeps, type BookService } from '../book.service.ts';

function makeBook(key: string, title: string): CatalogBook {
  return {
    openLibraryKey: key,
    title,
    authorNames: ['Robert C. Martin'],
    firstPublishYear: 2008,
    coverId: null,
  };
}

const cleanCode = makeBook('OL1W', 'Clean Code');
const cleanCoder = makeBook('OL2W', 'The Clean Coder');
const cleanArchitecture = makeBook('OL3W', 'Clean Architecture');

let deps: { [K in keyof BookDeps]: Mocked<BookDeps[K]> };
let bookService: BookService;

beforeEach(() => {
  deps = {
    bookRepo: {
      upsert: vi.fn(async () => ok(7)),
      findIdByKey: vi.fn(async () => ok(undefined)),
      search: vi.fn(async () => ok([cleanCode])),
    },
    openLibrary: {
      searchBooks: vi.fn(async () => ok([cleanCoder, cleanCode, cleanArchitecture])),
      findBook: vi.fn(async () => ok(cleanCode)),
    },
  };
  bookService = createBookService(deps);
});

async function searchTitles(query: string, limit: number) {
  const found = (await bookService.searchBooks(query, limit))._unsafeUnwrap();
  return found.map((book) => book.title);
}

describe('searchBooks', () => {
  test("puts the stored books first, then Open Library's, each book once", async () => {
    expect(await searchTitles('clean', 10)).toEqual([
      'Clean Code',
      'The Clean Coder',
      'Clean Architecture',
    ]);
  });

  test('returns at most `limit` books in all', async () => {
    expect(await searchTitles('clean', 2)).toEqual(['Clean Code', 'The Clean Coder']);
  });

  test("answers the stored books alone when Open Library can't be reached", async () => {
    deps.openLibrary.searchBooks.mockImplementation(async () =>
      err({ type: 'OPEN_LIBRARY_UNAVAILABLE' })
    );

    expect(await searchTitles('clean', 10)).toEqual(['Clean Code']);
  });

  test("gives a book with a cover's id the cover's URL", async () => {
    deps.bookRepo.search.mockImplementation(async () => ok([{ ...cleanCode, coverId: 8065615 }]));
    deps.openLibrary.searchBooks.mockImplementation(async () => ok([]));

    const found = (await bookService.searchBooks('clean', 10))._unsafeUnwrap();

    expect(found[0]?.coverUrl).toBe('https://covers.openlibrary.org/b/id/8065615-M.jpg');
  });
});

describe('findOrStoreBook', () => {
  test('returns the id of a stored book, without asking Open Library', async () => {
    deps.bookRepo.findIdByKey.mockImplementation(async () => ok(3));

    expect((await bookService.findOrStoreBook('OL1W'))._unsafeUnwrap()).toBe(3);
    expect(deps.openLibrary.findBook).not.toHaveBeenCalled();
  });

  test('stores a book from Open Library the first time, and returns its id', async () => {
    expect((await bookService.findOrStoreBook('OL1W'))._unsafeUnwrap()).toBe(7);
    expect(deps.bookRepo.upsert).toHaveBeenCalledExactlyOnceWith(cleanCode);
  });

  test('returns UNKNOWN_BOOK for a key that Open Library has no work for', async () => {
    deps.openLibrary.findBook.mockImplementation(async () => ok(undefined));

    expect((await bookService.findOrStoreBook('OL9W'))._unsafeUnwrapErr()).toEqual({
      type: 'UNKNOWN_BOOK',
    });
    expect(deps.bookRepo.upsert).not.toHaveBeenCalled();
  });

  test("returns BOOK_CATALOG_UNAVAILABLE for a new book when Open Library can't be reached", async () => {
    deps.openLibrary.findBook.mockImplementation(async () =>
      err({ type: 'OPEN_LIBRARY_UNAVAILABLE' })
    );

    expect((await bookService.findOrStoreBook('OL1W'))._unsafeUnwrapErr()).toEqual({
      type: 'BOOK_CATALOG_UNAVAILABLE',
    });
  });
});
