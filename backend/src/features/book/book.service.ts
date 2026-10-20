import { err, ok, safeTry, type Result } from 'neverthrow';
import type { InvalidRef } from '../../lib/repo/index.ts';
import type { UserNotFound } from '../user/index.ts';
import type { bookReviewRepo, ReviewPage } from './book-review.repo.ts';
import type { BookCounts, bookRepo, ListedBook } from './book.repo.ts';
import {
  toBook,
  type BookArea,
  type BookDetails,
  type BookFilters,
  type BookListItem,
  type BookOrder,
  type BookRecommendation,
  type BookReview,
  type BookReviewDraft,
} from './book.schemas.ts';

export type UnknownBook = { type: 'UNKNOWN_BOOK' };

export type BookNotFound = { type: 'BOOK_NOT_FOUND' };

export type BookList = { books: BookListItem[]; total: number };

export type BookCountList = {
  areas: { area: BookArea; bookCount: number; topBook: BookListItem | null }[];
  tags: BookCounts['tags'];
};

export type BookDeps = {
  bookRepo: Pick<
    typeof bookRepo,
    | 'findIdByKey'
    | 'findByKey'
    | 'findTags'
    | 'search'
    | 'count'
    | 'findRatingSummary'
    | 'recommend'
    | 'findTagsAmongInterests'
  >;
  bookReviewRepo: Pick<
    typeof bookReviewRepo,
    'save' | 'delete' | 'findById' | 'findByUser' | 'findPage'
  >;
};

const BOOK_NOT_FOUND: BookNotFound = { type: 'BOOK_NOT_FOUND' };
const USER_NOT_FOUND: UserNotFound = { type: 'USER_NOT_FOUND' };

export function createBookService({ bookRepo, bookReviewRepo }: BookDeps) {
  return {
    /** Without an order, the closest matches to a query first, or else the best rated first. */
    async searchBooks(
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

    async getBook(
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

    /** The id of the catalog's book with the key, for a content that's about it. */
    async findBookId(openLibraryKey: string): Promise<Result<number, UnknownBook>> {
      const id = (await bookRepo.findIdByKey(openLibraryKey)).unwrapOr(undefined);
      return id === undefined ? err({ type: 'UNKNOWN_BOOK' }) : ok(id);
    },

    async listReviews(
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

        const saved = await bookReviewRepo.save(userId, bookId, draft);
        if (saved.isErr()) return err(toSaveError(saved.error));

        const review = yield* await bookReviewRepo.findById(saved.value);
        if (review === undefined) {
          throw new Error(`Review ${saved.value} is gone right after it was saved`);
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

        const deleted = await bookReviewRepo.delete(userId, bookId);
        // Nothing references a review.
        if (deleted.isErr()) {
          throw new Error('A review could not be deleted', { cause: deleted.error });
        }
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

export type BookService = ReturnType<typeof createBookService>;

function toBookListItem(listed: ListedBook): BookListItem {
  const { id: _id, overallAverage, reviewCount, ...book } = listed;
  return { ...toBook(book), rating: { average: overallAverage, count: reviewCount } };
}

/** What a failed save of a review means, by the key that its foreign key is on. */
function toSaveError(error: InvalidRef): BookNotFound | UserNotFound {
  // The reviewer was deleted after their token was issued.
  if (error.key === 'userId') return USER_NOT_FOUND;
  // The book was deleted after it was read.
  if (error.key === 'bookId') return BOOK_NOT_FOUND;
  throw new Error('Unexpected failure to save a review', { cause: error });
}
