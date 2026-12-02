import fs from 'node:fs/promises';
import { beforeEach, describe, expect, test } from 'vitest';
import {
  createFakeBackendClient,
  type FakeBackendClient,
} from '../../../test/fake-backend-client.ts';
import { makeBackendUser } from '../../../test/users.ts';
import { WRITTEN_REVIEWS } from '../demo-data/reviews.ts';
import { db } from '../db.ts';
import { replaceDemoReviews } from '../demo-seeds/reviews.ts';
import type { SeedBook } from '../scripts/open-library-books.ts';
import { upsertBooks } from '../seeds/books.ts';

const BOOKS_FILE = new URL('../generated/open-library-books.generated.json', import.meta.url);

const READER_NAMES = [...new Set(WRITTEN_REVIEWS.map((review) => review.reader))];

let backendClient: FakeBackendClient;

async function countReviews(): Promise<number> {
  const row = await db
    .selectFrom('book_review')
    .select((eb) => eb.fn.countAll<string>().as('count'))
    .executeTakeFirstOrThrow();
  return Number(row.count);
}

describe('the demo reviews', { timeout: 15_000 }, () => {
  beforeEach(async () => {
    backendClient = createFakeBackendClient();
    const books: SeedBook[] = JSON.parse(await fs.readFile(BOOKS_FILE, 'utf8'));
    await upsertBooks(db, backendClient, books);
  });

  /** The demo readers in the backend, each interested in the tags of some of the books. */
  async function addDemoReaders() {
    const interests = (await backendClient.findOrCreateTags(['Java', 'Python', 'SQL']))
      ._unsafeUnwrap()
      .map((tag) => tag.id);
    READER_NAMES.forEach((name, index) => {
      backendClient.addUser(makeBackendUser(index + 1, name, { interestTagIds: interests }));
    });
  }

  test('adds the written reviews, and more than 10 reviews without a text by each reader', async () => {
    await addDemoReaders();

    await replaceDemoReviews(db, backendClient);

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
    await replaceDemoReviews(db, backendClient);
    const reviewCount = await countReviews();

    await replaceDemoReviews(db, backendClient);

    expect(await countReviews()).toBe(reviewCount);
  });

  test("fails with a message to run the backend's demo seeds first when it has no demo readers", async () => {
    await expect(replaceDemoReviews(db, backendClient)).rejects.toThrow(
      "Could not find the demo readers: run the backend's demo seeds before it first"
    );
  });
});
