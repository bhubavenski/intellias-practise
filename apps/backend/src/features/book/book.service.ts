import { err, ok, safeTry, type Result } from 'neverthrow';
import type { UserNotFound } from '../user/index.ts';
import type { createBookReviewRepo, ReviewPage } from './book-review.repo.ts';
import {
  BOOK_NOT_FOUND,
  UNKNOWN_BOOK,
  type BookNotFound,
  type UnknownBook,
} from './book.errors.ts';
import type { createBookRepo } from './book.repo.ts';
import {
  toBook,
  type BookCountList,
  type BookDetails,
  type BookFilters,
  type BookList,
  type BookOrder,
  type BookRecommendation,
  type BookReview,
  type BookReviewDraft,
  type CopiedBook,
} from './book.schemas.ts';
import { toBookListItem } from './book.utils.ts';

export function createBookService({ bookRepo, bookReviewRepo }: BookDeps) {
  return {
    /** Without an order, the closest matches to a query first, or else the best rated first. */
    async getBooksBy(
      filters: BookFilters,
      order: BookOrder | undefined,
      limit: number,
      offset: number
    ): Promise<Result<BookList, never>> {
      const defaultOrder = filters.query === undefined ? 'rating' : 'relevance';
      const found = await bookRepo.search(filters, order ?? defaultOrder, limit, offset);
      return found.map(({ books, total }) => ({ books: books.map(toBookListItem), total }));
    },

    async countBooks(filters: BookFilters): Promise<Result<BookCountList, never>> {
      const counts = await bookRepo.count(filters);
      return counts.map(({ areas, tags }) => ({
        areas: areas.map(({ topBook, ...area }) => ({
          ...area,
          topBook: topBook && toBookListItem(topBook),
        })),
        tags,
      }));
    },

    async getBookBy(
      openLibraryKey: string,
      viewerId: number
    ): Promise<Result<BookDetails, BookNotFound>> {
      return safeTry(async function* () {
        const book = yield* await bookRepo.findByKey(openLibraryKey);
        if (book === undefined) return err(BOOK_NOT_FOUND);

        const { id, ...catalogBook } = book;
        const [tags, ratingSummary, myReview] = await Promise.all([
          bookRepo.findTags(id),
          bookRepo.findRatingSummary(id),
          bookReviewRepo.findByUser(viewerId, id),
        ]);
        return ok({
          ...toBook(catalogBook),
          tags: yield* tags,
          ratingSummary: yield* ratingSummary,
          myReview: (yield* myReview) ?? null,
        });
      });
    },

    /** Forwards to bookRepo.saveCopies. */
    async saveBookCopies(books: CopiedBook[]): Promise<Result<void, never>> {
      return bookRepo.saveCopies(books);
    },

    /** The id of the catalog's book with the key, for a content that's about it. */
    async getBookIdBy(openLibraryKey: string): Promise<Result<number, UnknownBook>> {
      const id = (await bookRepo.findIdByKey(openLibraryKey)).unwrapOr(undefined);
      return id === undefined ? err(UNKNOWN_BOOK) : ok(id);
    },

    async getReviewsBy(
      openLibraryKey: string,
      before: number | undefined,
      limit: number
    ): Promise<Result<ReviewPage, BookNotFound>> {
      return safeTry(async function* () {
        const bookId = yield* await findStoredBookId(openLibraryKey);
        return bookReviewRepo.findPage(bookId, before, limit);
      });
    },

    async saveReview(
      openLibraryKey: string,
      userId: number,
      draft: BookReviewDraft
    ): Promise<Result<BookReview, BookNotFound | UserNotFound>> {
      return safeTry(async function* () {
        const bookId = yield* await findStoredBookId(openLibraryKey);

        const reviewId = yield* await bookReviewRepo.save(userId, bookId, draft);

        const review = yield* await bookReviewRepo.findById(reviewId);
        if (review === undefined) {
          throw new Error(`Review ${reviewId} is gone right after it was saved`);
        }
        return ok(review);
      });
    },

    /** Deleting a review that isn't there changes nothing. */
    async deleteReview(
      openLibraryKey: string,
      userId: number
    ): Promise<Result<void, BookNotFound>> {
      return safeTry(async function* () {
        const bookId = yield* await findStoredBookId(openLibraryKey);

        await bookReviewRepo.delete(userId, bookId);
        return ok(undefined);
      });
    },

    /** The books with the most tags among the user's interests, with those tags. */
    async recommendBooks(
      userId: number,
      limit: number
    ): Promise<Result<BookRecommendation[], never>> {
      return safeTry(async function* () {
        const books = yield* await bookRepo.recommend(userId, limit);
        const bookIds = books.map((book) => book.id);
        const tagsByBook = yield* await bookRepo.findTagsAmongInterests(userId, bookIds);

        return ok(
          books.map((book) => ({
            book: toBookListItem(book),
            matchingTags: tagsByBook.get(book.id) ?? [],
          }))
        );
      });
    },
  };

  async function findStoredBookId(openLibraryKey: string): Promise<Result<number, BookNotFound>> {
    const id = (await bookRepo.findIdByKey(openLibraryKey)).unwrapOr(undefined);
    return id === undefined ? err(BOOK_NOT_FOUND) : ok(id);
  }
}

export type BookDeps = {
  bookRepo: Pick<
    ReturnType<typeof createBookRepo>,
    | 'findIdByKey'
    | 'findByKey'
    | 'findTags'
    | 'search'
    | 'count'
    | 'findRatingSummary'
    | 'recommend'
    | 'findTagsAmongInterests'
    | 'saveCopies'
  >;
  bookReviewRepo: Pick<
    ReturnType<typeof createBookReviewRepo>,
    'save' | 'delete' | 'findById' | 'findByUser' | 'findPage'
  >;
};

export type BookService = ReturnType<typeof createBookService>;
