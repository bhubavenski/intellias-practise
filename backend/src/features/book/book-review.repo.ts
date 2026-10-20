import { sql } from 'kysely';
import { toPage } from '../../lib/page.ts';
import { BaseRepo } from '../../lib/repo/index.ts';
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
] as const;

export type ReviewPage = { reviews: BookReview[]; nextBefore: number | null };

class BookReviewRepo extends BaseRepo<'book_review'> {
  constructor() {
    super('book_review');
  }

  /** Writes the user's review of the book, or replaces the scores and the text of the one there. */
  save(userId: number, bookId: number, { scores, text }: BookReviewDraft) {
    return this.write(
      async () => {
        const row = await this.db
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
      { unique: [] }
    );
  }

  /** Removing a review that isn't there changes nothing. */
  delete(userId: number, bookId: number) {
    return this.remove(async () => {
      await this.db
        .deleteFrom('book_review')
        .where('userId', '=', userId)
        .where('bookId', '=', bookId)
        .execute();
    });
  }

  findById(id: number) {
    return this.read(async () => {
      const row = await this.selectReviews().where('book_review.id', '=', id).executeTakeFirst();
      return row && toReview(row);
    });
  }

  findByUser(userId: number, bookId: number) {
    return this.read(async () => {
      const row = await this.selectReviews()
        .where('book_review.userId', '=', userId)
        .where('book_review.bookId', '=', bookId)
        .executeTakeFirst();
      return row && toReview(row);
    });
  }

  /** A page of the book's reviews, the newest first, older than the review `before`. */
  findPage(bookId: number, before: number | undefined, limit: number) {
    return this.read<ReviewPage>(async () => {
      let select = this.selectReviews().where('book_review.bookId', '=', bookId);
      if (before !== undefined) select = select.where('book_review.id', '<', before);

      const rows = await select
        .orderBy('book_review.id', 'desc')
        .limit(limit + 1)
        .execute();
      const page = toPage(rows, limit);
      return { reviews: page.items.map(toReview), nextBefore: page.next };
    });
  }

  private selectReviews() {
    return this.db
      .selectFrom('book_review')
      .innerJoin('user', 'user.id', 'book_review.userId')
      .select(REVIEW_COLUMNS);
  }
}

export const bookReviewRepo = new BookReviewRepo();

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
};

function toReview(row: ReviewRow): BookReview {
  const { id, text, createdAt, updatedAt, reviewerId, reviewerName, ...scores } = row;
  const reviewer = { id: reviewerId, name: reviewerName };
  return { id, reviewer, scores, text, createdAt, updatedAt };
}
