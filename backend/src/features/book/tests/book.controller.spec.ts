import type Koa from 'koa';
import { err, ok } from 'neverthrow';
import request from 'supertest';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import { CONFIG } from '../../../config.ts';
import { createApp } from '../../../create-app.ts';
import { createAccessToken } from '../../auth/tokens.ts';
import type { Book } from '../book.schemas.ts';
import type { BookService } from '../book.service.ts';

const cleanCode: Book = {
  openLibraryKey: 'OL17618370W',
  title: 'Clean Code',
  authorNames: ['Robert C. Martin'],
  firstPublishYear: 2008,
  coverUrl: 'https://covers.openlibrary.org/b/id/8065615-M.jpg',
  area: 'architecture',
};
const cleanCodeDetails = { ...cleanCode, tags: [{ id: 4, name: 'Testing' }] };
const accessToken = createAccessToken(7, CONFIG.JWT_SECRET);

let bookService: Mocked<BookService>;
let app: ReturnType<Koa['callback']>;

beforeEach(() => {
  bookService = {
    searchBooks: vi.fn(async () => ok([cleanCode])),
    getBook: vi.fn(async () => ok(cleanCodeDetails)),
    findBookId: vi.fn(),
  };
  app = createApp({ bookService }).callback();
});

function searchBooks(query: Record<string, string>) {
  return request(app).get('/books').query(query).set('Authorization', `Bearer ${accessToken}`);
}

function getBook(key: string) {
  return request(app).get(`/books/${key}`).set('Authorization', `Bearer ${accessToken}`);
}

describe('GET /books', () => {
  test('returns 200 with the books found for the normalized query, 10 by default', async () => {
    const response = await searchBooks({ query: '  Clean  COD ' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ books: [cleanCode] });
    expect(bookService.searchBooks).toHaveBeenCalledExactlyOnceWith({ query: 'clean cod' }, 10);
  });

  test('searches by the area and the tag without a query', async () => {
    await searchBooks({ area: 'frontend', tagId: '31', limit: '20' });

    expect(bookService.searchBooks).toHaveBeenCalledExactlyOnceWith(
      { area: 'frontend', tagId: 31 },
      20
    );
  });

  test.each([
    { query: { query: 'c' }, why: 'a query under 2 characters' },
    { query: { area: 'cooking' }, why: 'an area the catalog has no books in' },
    { query: { tagId: 'react' }, why: "a tag id that isn't a number" },
  ])('answers 400 INVALID_QUERY for $why, without searching', async ({ query }) => {
    const response = await searchBooks(query);

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('INVALID_QUERY');
    expect(bookService.searchBooks).not.toHaveBeenCalled();
  });

  test('answers 401 MISSING_ACCESS_TOKEN without a token, without searching', async () => {
    const response = await request(app).get('/books').query({ query: 'clean' });

    expect(response.status).toBe(401);
    expect(bookService.searchBooks).not.toHaveBeenCalled();
  });
});

describe('GET /books/:openLibraryKey', () => {
  test('returns 200 with the book and its tags', async () => {
    const response = await getBook('OL17618370W');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ book: cleanCodeDetails });
    expect(bookService.getBook).toHaveBeenCalledExactlyOnceWith('OL17618370W');
  });

  test('answers 404 BOOK_NOT_FOUND for a key the catalog has no book for', async () => {
    bookService.getBook.mockImplementation(async () => err({ type: 'BOOK_NOT_FOUND' }));

    const response = await getBook('OL1W');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ code: 'BOOK_NOT_FOUND', message: 'Book not found' });
  });

  test("answers 404 BOOK_NOT_FOUND for a key that isn't a work's, without looking it up", async () => {
    const response = await getBook('OL1A');

    expect(response.status).toBe(404);
    expect(response.body.code).toBe('BOOK_NOT_FOUND');
    expect(bookService.getBook).not.toHaveBeenCalled();
  });
});
