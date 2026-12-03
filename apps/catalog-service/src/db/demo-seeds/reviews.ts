import type { Kysely, Selectable } from 'kysely';
import { CONFIG } from '../../config.ts';
import {
  createCoreServiceClient,
  type CoreServiceClient,
  type UserWithInterests,
} from '../../features/core-service-client/index.ts';
import { hoursAgo, idOf } from '../demo-data/lookups.ts';
import { makeDemoScores, stableFraction } from '../demo-data/review-scores.ts';
import {
  SCORED_BOOKS_PER_READER,
  WRITTEN_REVIEWS,
  type DemoScores,
} from '../demo-data/reviews.ts';
import type { Book as DbBook, DB } from '../generated/schema.generated.ts';

/** Keeps a query's parameters under Postgres's limit of 65,535. */
const BATCH_SIZE = 500;

/** The share of the books with written reviews that each reader also scores. */
const KNOWN_BOOK_SHARE = 0.4;

/** The made-up reviews are spread over the last 90 days. */
const REVIEW_PERIOD_HOURS = 90 * 24;

export async function seed(db: Kysely<DB>): Promise<void> {
  const coreServiceClient = createCoreServiceClient({
    baseUrl: CONFIG.CORE_SERVICE_URL,
    timeoutMs: CONFIG.CORE_SERVICE_TIMEOUT_MS,
  });
  await replaceDemoReviews(db, coreServiceClient);
}

/**
 * Replaces the demo readers' reviews: the written ones, and scores without a text for
 * SCORED_BOOKS_PER_READER books with the reader's interests and for some of the books with written
 * reviews, so that the best known books get several reviews. The demo readers are the writers of
 * the written reviews, whom core-service's demo seeds create; the catalog copies them, with the
 * interests that pick their books. The books are picked the same way on every run.
 */
export async function replaceDemoReviews(
  db: Kysely<DB>,
  coreServiceClient: Pick<CoreServiceClient, 'getUsersBy'>
): Promise<void> {
  const readers = await findDemoReaders(coreServiceClient);
  const readerIds = new Map(readers.map((reader) => [reader.name, reader.id]));
  const knownBooks = await findWrittenReviewBooks(db);
  const knownBookIds = new Map([...knownBooks].map(([key, book]) => [key, book.id]));

  const rows = new Map<string, ReviewRow>();
  for (const reader of readers) {
    const knownBooksScored = [...knownBooks.values()].filter(
      (book) => stableFraction(reader.name, book.openLibraryKey, 'known') < KNOWN_BOOK_SHARE
    );
    const interestBooks = await pickScoredBooks(db, reader);
    for (const book of [...interestBooks, ...knownBooksScored]) {
      const place = stableFraction(reader.name, book.openLibraryKey, 'date');
      const createdAt = hoursAgo(place * REVIEW_PERIOD_HOURS);
      rows.set(`${reader.id}/${book.id}`, {
        userId: reader.id,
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
      .insertInto('user')
      .values(
        readers.map((reader) => ({
          id: reader.id,
          name: reader.name,
          avatarImageId: reader.avatar?.id ?? null,
          avatarWidth: reader.avatar?.width ?? null,
          avatarHeight: reader.avatar?.height ?? null,
        }))
      )
      .onConflict((conflict) =>
        conflict.column('id').doUpdateSet((eb) => ({
          name: eb.ref('excluded.name'),
          avatarImageId: eb.ref('excluded.avatarImageId'),
          avatarWidth: eb.ref('excluded.avatarWidth'),
          avatarHeight: eb.ref('excluded.avatarHeight'),
        }))
      )
      .execute();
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

/** The writers of the written reviews, as core-service has them. */
async function findDemoReaders(
  coreServiceClient: Pick<CoreServiceClient, 'getUsersBy'>
): Promise<UserWithInterests[]> {
  const names = [...new Set(WRITTEN_REVIEWS.map((review) => review.reader))];
  const found = await coreServiceClient.getUsersBy({ userIds: [], names });
  if (found.isErr()) {
    throw new Error('Could not find the demo readers: core-service does not answer');
  }
  if (found.value.length === 0) {
    throw new Error(
      "Could not find the demo readers: run core-service's demo seeds before it first"
    );
  }
  return found.value;
}

/**
 * Books with any of the reader's interests. Each book has a place of its own that every reader
 * shares, moved a little for each reader, so that readers of the same interests mostly review the
 * same books and a book gets several reviews.
 */
async function pickScoredBooks(
  db: Kysely<DB>,
  reader: UserWithInterests
): Promise<CatalogBookRow[]> {
  if (reader.interestTagIds.length === 0) return [];

  const books: CatalogBookRow[] = await db
    .selectFrom('book')
    .innerJoin('book_tag_xref', 'book_tag_xref.bookId', 'book.id')
    .where('book_tag_xref.tagId', 'in', reader.interestTagIds)
    .select(['book.id', 'book.openLibraryKey', 'book.firstPublishYear'])
    .distinct()
    .execute();

  return books
    .map((book) => {
      const sharedPlace = stableFraction(book.openLibraryKey, 'place');
      const readerPlace = stableFraction(reader.name, book.openLibraryKey);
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

type CatalogBookRow = Pick<Selectable<DbBook>, 'id' | 'openLibraryKey' | 'firstPublishYear'>;

type ReviewRow = DemoScores & {
  userId: number;
  bookId: number;
  text: string;
  createdAt: Date;
  updatedAt: Date;
};
