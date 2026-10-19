import { describe, expect, test } from 'vitest';
import { commentDraftSchema } from '../../features/comment/comment.schemas.ts';
import { postDraftSchema } from '../../features/post/post.schemas.ts';
import { DEMO_COMMENTS } from '../demo-data/conversations.ts';
import { DEMO_POSTS, DEMO_REPOSTS } from '../demo-data/posts.ts';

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

  test.each([...DEMO_COMMENTS, ...replies])('the comment "$text"', ({ text }) => {
    const parsed = commentDraftSchema.safeParse({ text });

    expect(parsed.error?.issues).toBeUndefined();
  });
});
