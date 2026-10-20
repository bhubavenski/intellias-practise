import { ok } from 'neverthrow';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import type { CatalogBook } from '../book.schemas.ts';
import { createBookService, type BookDeps, type BookService } from '../book.service.ts';

const cleanCode: CatalogBook = {
  openLibraryKey: 'OL17618370W',
  title: 'Clean Code',
  authorNames: ['Robert C. Martin'],
  firstPublishYear: 2008,
  coverId: 8065615,
  area: 'architecture',
};
const testing = { id: 4, name: 'Testing' };

let deps: { [K in keyof BookDeps]: Mocked<BookDeps[K]> };
let bookService: BookService;

beforeEach(() => {
  deps = {
    bookRepo: {
      findIdByKey: vi.fn(async () => ok(3)),
      findByKey: vi.fn(async () => ok({ id: 3, ...cleanCode })),
      findTags: vi.fn(async () => ok([testing])),
      search: vi.fn(async () => ok([cleanCode])),
    },
  };
  bookService = createBookService(deps);
});

describe('searchBooks', () => {
  test("gives a book with a cover's id the cover's URL", async () => {
    const found = (await bookService.searchBooks({ query: 'clean' }, 10))._unsafeUnwrap();

    expect(found[0]?.coverUrl).toBe('https://covers.openlibrary.org/b/id/8065615-M.jpg');
  });

  test('gives a book without a cover no cover URL', async () => {
    deps.bookRepo.search.mockImplementation(async () => ok([{ ...cleanCode, coverId: null }]));

    const found = (await bookService.searchBooks({ query: 'clean' }, 10))._unsafeUnwrap();

    expect(found[0]?.coverUrl).toBeNull();
  });
});

describe('getBook', () => {
  test('returns the book with its tags, without its row id', async () => {
    const book = (await bookService.getBook('OL17618370W'))._unsafeUnwrap();

    expect(book).toEqual({
      openLibraryKey: 'OL17618370W',
      title: 'Clean Code',
      authorNames: ['Robert C. Martin'],
      firstPublishYear: 2008,
      coverUrl: 'https://covers.openlibrary.org/b/id/8065615-M.jpg',
      area: 'architecture',
      tags: [testing],
    });
    expect(deps.bookRepo.findTags).toHaveBeenCalledExactlyOnceWith(3);
  });

  test('returns BOOK_NOT_FOUND for a key the catalog has no book for', async () => {
    deps.bookRepo.findByKey.mockImplementation(async () => ok(undefined));

    expect((await bookService.getBook('OL1W'))._unsafeUnwrapErr()).toEqual({
      type: 'BOOK_NOT_FOUND',
    });
  });
});

describe('findBookId', () => {
  test("returns the id of the catalog's book with the key", async () => {
    expect((await bookService.findBookId('OL17618370W'))._unsafeUnwrap()).toBe(3);
  });

  test('returns UNKNOWN_BOOK for a key the catalog has no book for', async () => {
    deps.bookRepo.findIdByKey.mockImplementation(async () => ok(undefined));

    expect((await bookService.findBookId('OL1W'))._unsafeUnwrapErr()).toEqual({
      type: 'UNKNOWN_BOOK',
    });
  });
});
