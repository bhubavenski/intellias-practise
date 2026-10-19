import type Koa from 'koa';
import { ok } from 'neverthrow';
import request from 'supertest';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import { CONFIG } from '../../../config.ts';
import { createApp } from '../../../create-app.ts';
import { createAccessToken } from '../../auth/tokens.ts';
import type { BookService } from '../book.service.ts';

const books = [
  {
    openLibraryKey: 'OL17618370W',
    title: 'Clean Code',
    authorNames: ['Robert C. Martin'],
    firstPublishYear: 2008,
    coverUrl: 'https://covers.openlibrary.org/b/id/8065615-M.jpg',
  },
];
const accessToken = createAccessToken(7, CONFIG.JWT_SECRET);

let bookService: Mocked<BookService>;
let app: ReturnType<Koa['callback']>;

beforeEach(() => {
  bookService = { searchBooks: vi.fn(async () => ok(books)), findOrStoreBook: vi.fn() };
  app = createApp({ bookService }).callback();
});

function searchBooks(query: Record<string, string>) {
  return request(app).get('/books').query(query).set('Authorization', `Bearer ${accessToken}`);
}

describe('GET /books', () => {
  test('returns 200 with the books found for the normalized query, 10 by default', async () => {
    const response = await searchBooks({ query: '  Clean  COD ' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ books });
    expect(bookService.searchBooks).toHaveBeenCalledExactlyOnceWith('clean cod', 10);
  });

  test('answers 400 INVALID_QUERY for a query under 2 characters, without searching', async () => {
    const response = await searchBooks({ query: 'c' });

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
