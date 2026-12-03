import { err, ok } from 'neverthrow';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import { makeBookFilters } from '../../../../test/books.ts';
import { CORE_SERVICE_UNAVAILABLE } from '../../core-service-client/core-service-client.errors.ts';
import { USER_NOT_FOUND } from '../../user/user.errors.ts';
import { BOOK_NOT_FOUND } from '../book.errors.ts';
import type { ListedBook } from '../book.repo.ts';
import type { BookReview, BookReviewDraft, CatalogBook, RatingSummary } from '../book.schemas.ts';
import { createBookService, type BookDeps, type BookService } from '../book.service.ts';

const cleanCode: CatalogBook = {
  openLibraryKey: 'OL17618370W',
  title: 'Clean Code',
  authorNames: ['Robert C. Martin'],
  firstPublishYear: 2008,
  coverId: 8065615,
  area: 'architecture',
};
const listedCleanCode: ListedBook = { id: 3, ...cleanCode, overallAverage: 4.5, reviewCount: 2 };
const testing = { id: 4, name: 'Testing' };
const unrated = { average: null, count: 0 };
const ratingSummary: RatingSummary = {
  overall: { average: 4.5, count: 2 },
  difficulty: unrated,
  depth: unrated,
  relevance: unrated,
  applicability: unrated,
  timeliness: unrated,
};
const ivansReview: BookReview = {
  id: 9,
  reviewer: { id: 1, name: 'ivan', avatar: null },
  scores: {
    overall: 5,
    difficulty: null,
    depth: null,
    relevance: null,
    applicability: null,
    timeliness: null,
  },
  text: 'Read it twice.',
  createdAt: new Date('2026-10-12T09:30:00.000Z'),
  updatedAt: new Date('2026-10-12T09:30:00.000Z'),
};
const draft: BookReviewDraft = { scores: ivansReview.scores, text: 'Read it twice.' };

let deps: { [K in keyof BookDeps]: Mocked<BookDeps[K]> };
let bookService: BookService;

beforeEach(() => {
  deps = {
    bookRepo: {
      findIdByKey: vi.fn(async () => ok(3)),
      findByKey: vi.fn(async () => ok({ id: 3, ...cleanCode })),
      findTags: vi.fn(async () => ok([testing])),
      search: vi.fn(async () => ok({ books: [listedCleanCode], total: 1 })),
      count: vi.fn(),
      findRatingSummary: vi.fn(async () => ok(ratingSummary)),
      recommend: vi.fn(async () => ok([listedCleanCode])),
      findTagsAmongInterests: vi.fn(async () => ok(new Map([[3, [testing]]]))),
    },
    bookReviewRepo: {
      save: vi.fn(async () => ok(9)),
      delete: vi.fn(async () => ok(undefined)),
      findById: vi.fn(async () => ok(ivansReview)),
      findByUser: vi.fn(async () => ok(undefined)),
      findPage: vi.fn(async () => ok({ reviews: [ivansReview], nextBefore: null })),
    },
    userService: {
      copyUser: vi.fn(async () => ok(undefined)),
      getInterestTagIdsBy: vi.fn(async () => ok([4, 6])),
    },
  };
  bookService = createBookService(deps);
});

describe('getBooksBy', () => {
  test("answers each book with its cover's URL and the average of its overall scores", async () => {
    const list = (await bookService.getBooksBy(makeBookFilters(), 'title', 20, 0))._unsafeUnwrap();

    expect(list).toEqual({
      books: [
        {
          openLibraryKey: 'OL17618370W',
          title: 'Clean Code',
          authorNames: ['Robert C. Martin'],
          firstPublishYear: 2008,
          coverUrl: 'https://covers.openlibrary.org/b/id/8065615-M.jpg',
          area: 'architecture',
          rating: { average: 4.5, count: 2 },
        },
      ],
      total: 1,
    });
  });

  test('orders by relevance without an order when there is a query', async () => {
    const filters = makeBookFilters({ query: 'clean' });

    await bookService.getBooksBy(filters, undefined, 20, 0);

    expect(deps.bookRepo.search).toHaveBeenCalledExactlyOnceWith(filters, 'relevance', 20, 0);
  });

  test('orders by rating without an order when there is no query', async () => {
    await bookService.getBooksBy(makeBookFilters(), undefined, 20, 40);

    expect(deps.bookRepo.search).toHaveBeenCalledExactlyOnceWith(
      makeBookFilters(),
      'rating',
      20,
      40
    );
  });
});

describe('countBooks', () => {
  test("answers each area's best rated book as a book of a list", async () => {
    deps.bookRepo.count.mockImplementation(async () =>
      ok({ areas: [{ area: 'architecture', bookCount: 1, topBook: listedCleanCode }], tags: [] })
    );

    const counts = (await bookService.countBooks(makeBookFilters()))._unsafeUnwrap();

    expect(counts.areas[0]?.topBook).toEqual(
      expect.objectContaining({ title: 'Clean Code', rating: { average: 4.5, count: 2 } })
    );
  });
});

describe('getBookBy', () => {
  test("returns the book with its tags, its reviews' summary and the viewer's review", async () => {
    deps.bookReviewRepo.findByUser.mockImplementation(async () => ok(ivansReview));

    const book = (await bookService.getBookBy('OL17618370W', 1))._unsafeUnwrap();

    expect(book).toEqual({
      openLibraryKey: 'OL17618370W',
      title: 'Clean Code',
      authorNames: ['Robert C. Martin'],
      firstPublishYear: 2008,
      coverUrl: 'https://covers.openlibrary.org/b/id/8065615-M.jpg',
      area: 'architecture',
      tags: [testing],
      ratingSummary,
      myReview: ivansReview,
    });
    expect(deps.bookReviewRepo.findByUser).toHaveBeenCalledExactlyOnceWith(1, 3);
  });

  test('returns null as the review of a viewer who has none', async () => {
    const book = (await bookService.getBookBy('OL17618370W', 2))._unsafeUnwrap();

    expect(book.myReview).toBeNull();
  });

  test('returns BOOK_NOT_FOUND for a key the catalog has no book for', async () => {
    deps.bookRepo.findByKey.mockImplementation(async () => ok(undefined));

    expect((await bookService.getBookBy('OL1W', 1))._unsafeUnwrapErr()).toEqual({
      type: 'BOOK_NOT_FOUND',
    });
  });
});

describe('reviews', () => {
  test('returns BOOK_NOT_FOUND for the reviews of a key the catalog has no book for', async () => {
    deps.bookRepo.findIdByKey.mockImplementation(async () => ok(undefined));

    const result = await bookService.getReviewsBy('OL1W', undefined, 20);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'BOOK_NOT_FOUND' });
    expect(deps.bookReviewRepo.findPage).not.toHaveBeenCalled();
  });

  test('copies the reviewer, then saves the review of the book and returns it as stored', async () => {
    const review = (await bookService.saveReview('OL17618370W', 1, draft))._unsafeUnwrap();

    expect(review).toEqual(ivansReview);
    expect(deps.userService.copyUser).toHaveBeenCalledExactlyOnceWith(1);
    expect(deps.bookReviewRepo.save).toHaveBeenCalledExactlyOnceWith(1, 3, draft);
  });

  test.each([USER_NOT_FOUND, CORE_SERVICE_UNAVAILABLE])(
    'returns $type and saves nothing when the reviewer cannot be copied',
    async (copyError) => {
      deps.userService.copyUser.mockImplementation(async () => err(copyError));

      const result = await bookService.saveReview('OL17618370W', 1, draft);

      expect(result._unsafeUnwrapErr()).toEqual(copyError);
      expect(deps.bookReviewRepo.save).not.toHaveBeenCalled();
    }
  );

  test('returns BOOK_NOT_FOUND for a book deleted after it was found', async () => {
    deps.bookReviewRepo.save.mockImplementation(async () => err(BOOK_NOT_FOUND));

    const result = await bookService.saveReview('OL17618370W', 1, draft);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'BOOK_NOT_FOUND' });
  });

  test("deletes the user's review of the book", async () => {
    (await bookService.deleteReview('OL17618370W', 1))._unsafeUnwrap();

    expect(deps.bookReviewRepo.delete).toHaveBeenCalledExactlyOnceWith(1, 3);
  });
});

describe('recommendBooks', () => {
  test("gives each recommended book its tags that are among the user's interests", async () => {
    const recommendations = (await bookService.recommendBooks(1, 10))._unsafeUnwrap();

    expect(recommendations).toEqual([
      {
        book: expect.objectContaining({ title: 'Clean Code', rating: { average: 4.5, count: 2 } }),
        matchingTags: [testing],
      },
    ]);
    expect(deps.bookRepo.recommend).toHaveBeenCalledExactlyOnceWith(1, [4, 6], 10);
    expect(deps.bookRepo.findTagsAmongInterests).toHaveBeenCalledExactlyOnceWith([4, 6], [3]);
  });

  test("returns CORE_SERVICE_UNAVAILABLE when core-service can't answer the user's interests", async () => {
    deps.userService.getInterestTagIdsBy.mockImplementation(async () => err(CORE_SERVICE_UNAVAILABLE));

    const result = await bookService.recommendBooks(1, 10);

    expect(result._unsafeUnwrapErr()).toEqual(CORE_SERVICE_UNAVAILABLE);
    expect(deps.bookRepo.recommend).not.toHaveBeenCalled();
  });

  test("gives no matching tags to a book without any of the user's interests", async () => {
    deps.bookRepo.findTagsAmongInterests.mockImplementation(async () => ok(new Map()));

    const [recommendation] = (await bookService.recommendBooks(1, 10))._unsafeUnwrap();

    expect(recommendation?.matchingTags).toEqual([]);
  });
});
