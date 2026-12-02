import fs from 'node:fs/promises';
import { beforeEach, describe, expect, test } from 'vitest';
import {
  createFakeCoreServiceClient,
  type FakeCoreServiceClient,
} from '../../../test/fake-core-service-client.ts';
import { makeCoreServiceUser } from '../../../test/users.ts';
import { WRITTEN_REVIEWS } from '../demo-data/reviews.ts';
import { db } from '../db.ts';
import { replaceDemoReviews } from '../demo-seeds/reviews.ts';
import type { SeedBook } from '../scripts/open-library-books.ts';
import { upsertBooks } from '../seeds/books.ts';

const BOOKS_FILE = new URL('../generated/open-library-books.generated.json', import.meta.url);

const READER_NAMES = [...new Set(WRITTEN_REVIEWS.map((review) => review.reader))];

let coreServiceClient: FakeCoreServiceClient;

async function countReviews(): Promise<number> {
  const row = await db
    .selectFrom('book_review')
    .select((eb) => eb.fn.countAll<string>().as('count'))
    .executeTakeFirstOrThrow();
  return Number(row.count);
}

describe('the demo reviews', { timeout: 15_000 }, () => {
  beforeEach(async () => {
    coreServiceClient = createFakeCoreServiceClient();
    const books: SeedBook[] = JSON.parse(await fs.readFile(BOOKS_FILE, 'utf8'));
    await upsertBooks(db, coreServiceClient, books);
  });

  /** The demo readers in core-service, each interested in the tags of some of the books. */
  async function addDemoReaders() {
    const interests = (await coreServiceClient.findOrCreateTags(['Java', 'Python', 'SQL']))
      ._unsafeUnwrap()
      .map((tag) => tag.id);
    READER_NAMES.forEach((name, index) => {
      coreServiceClient.addUser(makeCoreServiceUser(index + 1, name, { interestTagIds: interests }));
    });
  }

  test('adds the written reviews, and more than 10 reviews without a text by each reader', async () => {
    await addDemoReaders();

    await replaceDemoReviews(db, coreServiceClient);

    const reviews = await db
      .selectFrom('book_review')
      .innerJoin('user', 'user.id', 'book_review.userId')
      .select(['user.name', 'book_review.text'])
      .execute();
    const written = reviews.filter((review) => review.text !== '');
    expect(written).toHaveLength(WRITTEN_REVIEWS.length);
    for (const name of READER_NAMES) {
      const scoredOnly = reviews.filter((review) => review.name === name && review.text === '');
      expect(scoredOnly.length, name).toBeGreaterThan(10);
    }
  });

  test('keeps one review of each book by each reader when run again', async () => {
    await addDemoReaders();
    await replaceDemoReviews(db, coreServiceClient);
    const reviewCount = await countReviews();

    await replaceDemoReviews(db, coreServiceClient);

    expect(await countReviews()).toBe(reviewCount);
  });

  test("fails with a message to run core-service's demo seeds first when it has no demo readers", async () => {
    await expect(replaceDemoReviews(db, coreServiceClient)).rejects.toThrow(
      "Could not find the demo readers: run core-service's demo seeds before it first"
    );
  });
});
