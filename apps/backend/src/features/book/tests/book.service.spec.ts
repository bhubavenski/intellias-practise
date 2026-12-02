import { ok } from 'neverthrow';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import { createBookService, type BookRepo, type BookService } from '../book.service.ts';

let bookRepo: Mocked<BookRepo>;
let bookService: BookService;

beforeEach(() => {
  bookRepo = {
    saveCopies: vi.fn(async () => ok(undefined)),
    findIdByKey: vi.fn(async () => ok(3)),
  };
  bookService = createBookService(bookRepo);
});

describe('getBookIdBy', () => {
  test('returns the id of the copied book with the key', async () => {
    expect((await bookService.getBookIdBy('OL17618370W'))._unsafeUnwrap()).toBe(3);
  });

  test('returns UNKNOWN_BOOK for a key the copy has no book for', async () => {
    bookRepo.findIdByKey.mockImplementation(async () => ok(undefined));

    expect((await bookService.getBookIdBy('OL1W'))._unsafeUnwrapErr()).toEqual({
      type: 'UNKNOWN_BOOK',
    });
  });
});
