import { filterCondition, toPage } from '@library-community/service-lib';
import { expressionBuilder, sql, type Kysely } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers, type DbErrorHandlers } from '../../lib/repo/index.ts';
import { imageFromJoin } from '../image/image.schemas.ts';
import { USER_NOT_FOUND } from '../user/user.errors.ts';
import { BOOK_NOT_FOUND } from './book.errors.ts';
import type { BookReview, BookReviewDraft } from './book.schemas.ts';

const REVIEW_COLUMNS = [
  'book_review.id',
  'book_review.overall',
  'book_review.difficulty',
  'book_review.depth',
  'book_review.relevance',
  'book_review.applicability',
  'book_review.timeliness',
  'book_review.text',
  'book_review.createdAt',
  'book_review.updatedAt',
  'user.id as reviewerId',
  'user.name as reviewerName',
  'avatar.id as avatarId',
  'avatar.width as avatarWidth',
  'avatar.height as avatarHeight',
] as const;

export function createBookReviewRepo(db: Kysely<DB>) {
  const { run } = createRepoHelpers('book_review');

  return {
    /**
     * Writes the user's review of the book, or replaces the scores and the text of the one there.
     */
    save(userId: number, bookId: number, { scores, text }: BookReviewDraft) {
      return run(
        async () => {
          const row = await db
            .insertInto('book_review')
            .values({ userId, bookId, ...scores, text })
            .onConflict((conflict) =>
              conflict.columns(['userId', 'bookId']).doUpdateSet({
                ...scores,
                text,
                updatedAt: sql`now()`,
              })
            )
            .returning('id')
            .executeTakeFirstOrThrow();
          return row.id;
        },
        { errorHandlers: mapSaveErrors() }
      );
    },

    /** Removing a review that isn't there changes nothing. */
    delete(userId: number, bookId: number) {
      return run(
        async () => {
          await db
            .deleteFrom('book_review')
            .where('userId', '=', userId)
            .where('bookId', '=', bookId)
            .execute();
        },
        { errorHandlers: {} }
      );
    },

    findById(id: number) {
      return run(
        async () => {
          const row = await selectReviews().where('book_review.id', '=', id).executeTakeFirst();
          return row && toReview(row);
        },
        { errorHandlers: {} }
      );
    },

    findByUser(userId: number, bookId: number) {
      return run(
        async () => {
          const row = await selectReviews()
            .where('book_review.userId', '=', userId)
            .where('book_review.bookId', '=', bookId)
            .executeTakeFirst();
          return row && toReview(row);
        },
        { errorHandlers: {} }
      );
    },

    /** A page of the book's reviews, the newest first, older than the review `before`. */
    findPage(bookId: number, before: number | undefined, limit: number) {
      return run(
        async () => {
          const eb = expressionBuilder<DB, 'book_review'>();
          const reviewCondition = filterCondition(
            { before },
            { before: (before) => eb('book_review.id', '<', before) }
          );

          const rows = await selectReviews()
            .where('book_review.bookId', '=', bookId)
            .where(reviewCondition)
            .orderBy('book_review.id', 'desc')
            .limit(limit + 1)
            .execute();
          const page = toPage(rows, limit);
          return { reviews: page.items.map(toReview), nextBefore: page.next };
        },
        { errorHandlers: {} }
      );
    },
  };

  function selectReviews() {
    return db
      .selectFrom('book_review')
      .innerJoin('user', 'user.id', 'book_review.userId')
      .leftJoin('image as avatar', 'avatar.id', 'user.avatarImageId')
      .select(REVIEW_COLUMNS);
  }
}

function mapSaveErrors() {
  return {
    FOREIGN_KEY_VIOLATION: (violation) => {
      switch (violation.column) {
        // The reviewer was deleted after their token was issued.
        case 'userId':
          return USER_NOT_FOUND;
        // The book was deleted after it was read.
        case 'bookId':
          return BOOK_NOT_FOUND;
        default: {
          const unhandled: never = violation.column;
          throw new Error('Unhandled foreign key', { cause: unhandled });
        }
      }
    },
  } satisfies DbErrorHandlers<'book_review'>;
}

function toReview(row: ReviewRow): BookReview {
  const reviewer = {
    id: row.reviewerId,
    name: row.reviewerName,
    avatar: imageFromJoin(row.avatarId, row.avatarWidth, row.avatarHeight),
  };
  const scores = {
    overall: row.overall,
    difficulty: row.difficulty,
    depth: row.depth,
    relevance: row.relevance,
    applicability: row.applicability,
    timeliness: row.timeliness,
  };
  return {
    id: row.id,
    reviewer,
    scores,
    text: row.text,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export type ReviewPage = { reviews: BookReview[]; nextBefore: number | null };

type ReviewRow = {
  id: number;
  overall: number;
  difficulty: number | null;
  depth: number | null;
  relevance: number | null;
  applicability: number | null;
  timeliness: number | null;
  text: string;
  createdAt: Date;
  updatedAt: Date;
  reviewerId: number;
  reviewerName: string;
  avatarId: string | null;
  avatarWidth: number | null;
  avatarHeight: number | null;
};
