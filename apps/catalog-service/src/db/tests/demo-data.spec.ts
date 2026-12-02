import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { bookReviewDraftSchema } from '../../features/book/book.schemas.ts';
import { WRITTEN_REVIEWS } from '../demo-data/reviews.ts';
import type { SeedBook } from '../scripts/open-library-books.ts';

const catalogKeys = new Set(
  (
    JSON.parse(
      fs.readFileSync(
        new URL('../generated/open-library-books.generated.json', import.meta.url),
        'utf8'
      )
    ) as SeedBook[]
  ).map((book) => book.openLibraryKey)
);

describe('the written reviews', () => {
  test.each(WRITTEN_REVIEWS)(
    "$reader's review of $bookKey passes the checks of the API",
    ({ scores, text }) => {
      const parsed = bookReviewDraftSchema.safeParse({ scores, text });

      expect(parsed.error?.issues).toBeUndefined();
    }
  );

  test.each(WRITTEN_REVIEWS)(
    "$reader's review is of $bookKey, a book of the catalog",
    ({ bookKey }) => {
      expect(catalogKeys.has(bookKey)).toBe(true);
    }
  );
});
