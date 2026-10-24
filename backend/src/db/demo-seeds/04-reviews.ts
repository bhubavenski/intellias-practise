import type { Selectable } from 'kysely';
import type { Kysely } from 'kysely';
import type { Book as DbBook, DB } from '../generated/schema.generated.ts';
import { findDemoReaderIds, hoursAgo, idOf, refuseInProduction } from '../demo-data/lookups.ts';
import { DEMO_READERS } from '../demo-data/readers.ts';
import { makeDemoScores, stableFraction } from '../demo-data/review-scores.ts';
import {
  SCORED_BOOKS_PER_READER,
  WRITTEN_REVIEWS,
  type DemoScores,
} from '../demo-data/reviews.ts';

/** Keeps a query's parameters under Postgres's limit of 65,535. */
const BATCH_SIZE = 500;

/** The share of the books with written reviews that each reader also scores. */
const KNOWN_BOOK_SHARE = 0.4;

/** The made-up reviews are spread over the last 90 days. */
const REVIEW_PERIOD_HOURS = 90 * 24;

type CatalogBookRow = Pick<Selectable<DbBook>, 'id' | 'openLibraryKey' | 'firstPublishYear'>;

type ReviewRow = DemoScores & {
  userId: number;
  bookId: number;
  text: string;
  createdAt: Date;
  updatedAt: Date;
};

/**
 * Replaces the demo readers' reviews: the written ones, and scores without a text for
 * SCORED_BOOKS_PER_READER books with the reader's interests and for some of the books with written
 * reviews, so that the best known books get several reviews. The books are picked the same way on
 * every run.
 */
export async function seed(db: Kysely<DB>): Promise<void> {
  refuseInProduction();
  const readerIds = await findDemoReaderIds(db);
  const knownBooks = await findWrittenReviewBooks(db);
  const knownBookIds = new Map([...knownBooks].map(([key, book]) => [key, book.id]));

  const rows = new Map<string, ReviewRow>();
  for (const reader of DEMO_READERS) {
    const userId = idOf(readerIds, reader.name, 'reader');
    const knownBooksScored = [...knownBooks.values()].filter(
      (book) => stableFraction(reader.name, book.openLibraryKey, 'known') < KNOWN_BOOK_SHARE
    );
    const interestBooks = await pickScoredBooks(db, userId, reader.name);
    for (const book of [...interestBooks, ...knownBooksScored]) {
      const place = stableFraction(reader.name, book.openLibraryKey, 'date');
      const createdAt = hoursAgo(place * REVIEW_PERIOD_HOURS);
      rows.set(`${userId}/${book.id}`, {
        userId,
        bookId: book.id,
        ...makeDemoScores(reader.name, book),
        text: '',
        createdAt,
        updatedAt: createdAt,
      });
    }
  }
  for (const { reader, bookKey, scores, text, daysAgo } of WRITTEN_REVIEWS) {
    const userId = idOf(readerIds, reader, 'reader');
    const bookId = idOf(knownBookIds, bookKey, 'book');
    const createdAt = hoursAgo(daysAgo * 24);
    const review = { userId, bookId, ...scores, text, createdAt, updatedAt: createdAt };
    rows.set(`${userId}/${bookId}`, review);
  }

  await db.transaction().execute(async (trx) => {
    await trx
      .deleteFrom('book_review')
      .where('userId', 'in', [...readerIds.values()])
      .execute();
    const reviews = [...rows.values()];
    for (let start = 0; start < reviews.length; start += BATCH_SIZE) {
      await trx
        .insertInto('book_review')
        .values(reviews.slice(start, start + BATCH_SIZE))
        .execute();
    }
  });
}

/**
 * Books with any of the reader's interests. Each book has a place of its own that every reader
 * shares, moved a little for each reader, so that readers of the same interests mostly review the
 * same books and a book gets several reviews.
 */
async function pickScoredBooks(
  db: Kysely<DB>,
  userId: number,
  readerName: string
): Promise<CatalogBookRow[]> {
  const books: CatalogBookRow[] = await db
    .selectFrom('book')
    .innerJoin('book_tag_xref', 'book_tag_xref.bookId', 'book.id')
    .innerJoin('user_tag_xref', 'user_tag_xref.tagId', 'book_tag_xref.tagId')
    .where('user_tag_xref.userId', '=', userId)
    .select(['book.id', 'book.openLibraryKey', 'book.firstPublishYear'])
    .distinct()
    .execute();

  return books
    .map((book) => {
      const sharedPlace = stableFraction(book.openLibraryKey, 'place');
      const readerPlace = stableFraction(readerName, book.openLibraryKey);
      return { book, place: sharedPlace * 0.9 + readerPlace * 0.1 };
    })
    .sort((a, b) => a.place - b.place)
    .slice(0, SCORED_BOOKS_PER_READER)
    .map(({ book }) => book);
}

/** The books with written reviews, by key. */
async function findWrittenReviewBooks(db: Kysely<DB>): Promise<Map<string, CatalogBookRow>> {
  const keys = WRITTEN_REVIEWS.map((review) => review.bookKey);
  const rows: CatalogBookRow[] = await db
    .selectFrom('book')
    .select(['id', 'openLibraryKey', 'firstPublishYear'])
    .where('openLibraryKey', 'in', keys)
    .execute();
  return new Map(rows.map((row) => [row.openLibraryKey, row]));
}
