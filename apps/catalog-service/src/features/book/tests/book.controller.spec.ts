import type Koa from 'koa';
import { err, ok } from 'neverthrow';
import request from 'supertest';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import { makeBookFilters } from '../../../../test/books.ts';
import { createTestAccessToken } from '../../../../test/access-token.ts';
import { createApp } from '../../../create-app.ts';
import type { BookListItem, BookReview } from '../book.schemas.ts';
import type { BookService } from '../book.service.ts';

const cleanCode: BookListItem = {
  openLibraryKey: 'OL17618370W',
  title: 'Clean Code',
  authorNames: ['Robert C. Martin'],
  firstPublishYear: 2008,
  coverUrl: 'https://covers.openlibrary.org/b/id/8065615-M.jpg',
  area: 'architecture',
  rating: { average: 4.5, count: 2 },
};
const review: BookReview = {
  id: 9,
  reviewer: { id: 7, name: 'ivan', avatar: null },
  scores: {
    overall: 5,
    difficulty: 2,
    depth: null,
    relevance: null,
    applicability: null,
    timeliness: null,
  },
  text: 'Read it twice.',
  createdAt: new Date('2026-10-12T09:30:00.000Z'),
  updatedAt: new Date('2026-10-12T09:30:00.000Z'),
};
const accessToken = createTestAccessToken(7);

let bookService: Mocked<BookService>;
let app: ReturnType<Koa['callback']>;

beforeEach(() => {
  bookService = {
    getBooksBy: vi.fn(async () => ok({ books: [cleanCode], total: 1 })),
    countBooks: vi.fn(async () => ok({ areas: [], tags: [] })),
    getBookBy: vi.fn(),
    getReviewsBy: vi.fn(async () => ok({ reviews: [review], nextBefore: null })),
    saveReview: vi.fn(async () => ok(review)),
    deleteReview: vi.fn(async () => ok(undefined)),
    recommendBooks: vi.fn(async () => ok([{ book: cleanCode, matchingTags: [] }])),
  };
  app = createApp({ bookService }).callback();
});

function get(path: string, query: string | Record<string, string> = {}) {
  return request(app).get(path).query(query).set('Authorization', `Bearer ${accessToken}`);
}

describe('GET /books', () => {
  test('returns 200 with a page of 20 books from the first, and the total, by default', async () => {
    const response = await get('/books');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ books: [cleanCode], total: 1 });
    expect(bookService.getBooksBy).toHaveBeenCalledExactlyOnceWith(
      makeBookFilters(),
      undefined,
      20,
      0
    );
  });

  test('takes repeated areas and tags, score ranges, years, an order and a page', async () => {
    await get(
      '/books',
      'query=%20Clean%20COD&area=frontend&area=mobile&tagId=43&tagId=12&difficultyMax=2' +
        '&timelinessMin=4&publishedFrom=2015&sort=rating&limit=10&offset=30'
    );

    expect(bookService.getBooksBy).toHaveBeenCalledExactlyOnceWith(
      makeBookFilters({
        query: 'clean cod',
        areas: ['frontend', 'mobile'],
        tagIds: [43, 12],
        scoreRanges: [
          { scale: 'difficulty', min: undefined, max: 2 },
          { scale: 'timeliness', min: 4, max: undefined },
        ],
        publishedFrom: 2015,
      }),
      'rating',
      10,
      30
    );
  });

  test.each([
    { query: { query: 'c' }, why: 'a query under 2 characters' },
    { query: { area: 'cooking' }, why: 'an area the catalog has no books in' },
    { query: { tagId: 'react' }, why: "a tag id that isn't a number" },
    { query: { difficultyMax: '6' }, why: 'a score above 5' },
    { query: { sort: 'popular' }, why: "an order the list doesn't have" },
    { query: { limit: '51' }, why: 'a page over 50 books' },
  ])('answers 400 INVALID_QUERY for $why, without searching', async ({ query }) => {
    const response = await get('/books', query);

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('INVALID_QUERY');
    expect(bookService.getBooksBy).not.toHaveBeenCalled();
  });

  test('answers 401 MISSING_ACCESS_TOKEN without a token, without searching', async () => {
    const response = await request(app).get('/books');

    expect(response.status).toBe(401);
    expect(bookService.getBooksBy).not.toHaveBeenCalled();
  });
});

describe('GET /books/counts', () => {
  test("counts the books with the list's filters from the query", async () => {
    const response = await get('/books/counts', { area: 'frontend' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ areas: [], tags: [] });
    expect(bookService.countBooks).toHaveBeenCalledExactlyOnceWith(
      makeBookFilters({ areas: ['frontend'] })
    );
  });
});

describe('GET /books/recommendations', () => {
  test('recommends 10 books to the signed-in user by default', async () => {
    const response = await get('/books/recommendations');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ recommendations: [{ book: cleanCode, matchingTags: [] }] });
    expect(bookService.recommendBooks).toHaveBeenCalledExactlyOnceWith(7, 10);
  });

  test("answers 503 CORE_SERVICE_UNAVAILABLE when core-service doesn't answer the user's interests", async () => {
    bookService.recommendBooks.mockImplementation(async () => err({ type: 'CORE_SERVICE_UNAVAILABLE' }));

    const response = await get('/books/recommendations');

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      code: 'CORE_SERVICE_UNAVAILABLE',
      message: 'core-service does not answer',
    });
  });
});

describe('GET /books/:openLibraryKey', () => {
  test('answers 404 BOOK_NOT_FOUND for a key the catalog has no book for', async () => {
    bookService.getBookBy.mockImplementation(async () => err({ type: 'BOOK_NOT_FOUND' }));

    const response = await get('/books/OL1W');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ code: 'BOOK_NOT_FOUND', message: 'Book not found' });
    expect(bookService.getBookBy).toHaveBeenCalledExactlyOnceWith('OL1W', 7);
  });

  test("answers 404 BOOK_NOT_FOUND for a key that isn't a work's, without looking it up", async () => {
    const response = await get('/books/OL1A');

    expect(response.status).toBe(404);
    expect(bookService.getBookBy).not.toHaveBeenCalled();
  });
});

describe('reviews', () => {
  test("lists the book's reviews older than `before`, `limit` at a time", async () => {
    const response = await get('/books/OL17618370W/reviews', { before: '230', limit: '5' });

    expect(response.status).toBe(200);
    expect(response.body.reviews).toHaveLength(1);
    expect(bookService.getReviewsBy).toHaveBeenCalledExactlyOnceWith('OL17618370W', 230, 5);
  });

  test("saves the signed-in user's review, with the scores it leaves out as null", async () => {
    const response = await request(app)
      .put('/books/OL17618370W/review')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ scores: { overall: 5, difficulty: 2 }, text: '  Read it twice. ' });

    expect(response.status).toBe(200);
    expect(response.body.review.id).toBe(9);
    expect(bookService.saveReview).toHaveBeenCalledExactlyOnceWith('OL17618370W', 7, {
      scores: review.scores,
      text: 'Read it twice.',
    });
  });

  test('answers 400 INVALID_BODY for a review without an overall score, without saving', async () => {
    const response = await request(app)
      .put('/books/OL17618370W/review')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ scores: { difficulty: 2 } });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('INVALID_BODY');
    expect(bookService.saveReview).not.toHaveBeenCalled();
  });

  test('answers 401 INVALID_ACCESS_TOKEN when the reviewer was deleted after signing in', async () => {
    bookService.saveReview.mockImplementation(async () => err({ type: 'USER_NOT_FOUND' }));

    const response = await request(app)
      .put('/books/OL17618370W/review')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ scores: { overall: 5 } });

    expect(response.status).toBe(401);
    expect(response.body.code).toBe('INVALID_ACCESS_TOKEN');
  });

  test.each([
    { route: 'GET /books/OL1A/reviews', send: () => get('/books/OL1A/reviews') },
    {
      route: 'PUT /books/OL1A/review',
      send: () =>
        request(app)
          .put('/books/OL1A/review')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({ scores: { overall: 5 } }),
    },
    {
      route: 'DELETE /books/OL1A/review',
      send: () =>
        request(app).delete('/books/OL1A/review').set('Authorization', `Bearer ${accessToken}`),
    },
  ])("$route answers 404 BOOK_NOT_FOUND for a key that isn't a work's", async ({ send }) => {
    const response = await send();

    expect(response.status).toBe(404);
    expect(response.body.code).toBe('BOOK_NOT_FOUND');
    expect(bookService.getReviewsBy).not.toHaveBeenCalled();
    expect(bookService.saveReview).not.toHaveBeenCalled();
    expect(bookService.deleteReview).not.toHaveBeenCalled();
  });

  test("deletes the signed-in user's review with 204", async () => {
    const response = await request(app)
      .delete('/books/OL17618370W/review')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(response.status).toBe(204);
    expect(bookService.deleteReview).toHaveBeenCalledExactlyOnceWith('OL17618370W', 7);
  });
});
