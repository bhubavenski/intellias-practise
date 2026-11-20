import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { registrationSchema } from '../../features/auth/auth.schema.ts';
import { bookReviewDraftSchema } from '../../features/book/book.schemas.ts';
import { commentDraftSchema } from '../../features/comment/comment.schemas.ts';
import { postDraftSchema } from '../../features/post/post.schemas.ts';
import { bioSchema } from '../../features/profile/profile.schemas.ts';
import { DEMO_COMMENTS } from '../demo-data/conversations.ts';
import { DEMO_POSTS, DEMO_REPOSTS } from '../demo-data/posts.ts';
import { DEMO_PASSWORD, DEMO_READERS } from '../demo-data/readers.ts';
import { WRITTEN_REVIEWS } from '../demo-data/reviews.ts';
import type { SeedBook } from '../scripts/open-library-books.ts';

const replies = DEMO_COMMENTS.flatMap((comment) => comment.replies);

describe('the demo data passes the checks of the API that the seeds skip', () => {
  test.each(DEMO_POSTS)(
    'the post "$title"',
    ({ title, summary, body, bookKey, tags, visibility }) => {
      const parsed = postDraftSchema.safeParse({ title, summary, body, bookKey, tags, visibility });

      expect(parsed.error?.issues).toBeUndefined();
    }
  );

  test.each(DEMO_REPOSTS)('the repost by $author', ({ body }) => {
    const parsed = postDraftSchema.safeParse({ body });

    expect(parsed.error?.issues).toBeUndefined();
  });

  test.each(DEMO_READERS)("$name's name, email and password", ({ name, email }) => {
    const parsed = registrationSchema.safeParse({ name, email, password: DEMO_PASSWORD });

    expect(parsed.error?.issues).toBeUndefined();
  });

  test.each(DEMO_READERS)("$name's bio", ({ bio }) => {
    const parsed = bioSchema.safeParse({ bio });

    expect(parsed.error?.issues).toBeUndefined();
  });

  test.each([...DEMO_COMMENTS, ...replies])('the comment "$text"', ({ text }) => {
    const parsed = commentDraftSchema.safeParse({ text });

    expect(parsed.error?.issues).toBeUndefined();
  });
});

const catalogKeys = new Set(
  (
    JSON.parse(
      fs.readFileSync(new URL('../generated/open-library-books.generated.json', import.meta.url), 'utf8')
    ) as SeedBook[]
  ).map((book) => book.openLibraryKey)
);
const readerNames = new Set(DEMO_READERS.map((reader) => reader.name));

describe('the written reviews', () => {
  test.each(WRITTEN_REVIEWS)(
    "$reader's review of $bookKey passes the checks of the API",
    ({ scores, text }) => {
      const parsed = bookReviewDraftSchema.safeParse({ scores, text });

      expect(parsed.error?.issues).toBeUndefined();
    }
  );

  test.each(WRITTEN_REVIEWS)("$reader's review is of $bookKey, a book of the catalog", ({ bookKey }) => {
    expect(catalogKeys.has(bookKey)).toBe(true);
  });

  test.each(WRITTEN_REVIEWS)('$reader is a demo reader', ({ reader }) => {
    expect(readerNames.has(reader)).toBe(true);
  });
});
