import { describe, expect, test } from 'vitest';
import { commentDraftSchema, commentEditSchema, commentPageSchema } from '../comment.schemas.ts';

describe('commentDraftSchema', () => {
  test('trims the text, and makes a comment on the post by default', () => {
    expect(commentDraftSchema.parse({ text: '  Agreed \n' })).toEqual({
      text: 'Agreed',
      parentCommentId: null,
    });
  });

  test.each([
    { text: '   ', why: 'empty once trimmed' },
    { text: 'a'.repeat(2001), why: 'over 2000 characters' },
  ])('rejects a text $why, with the length it takes', ({ text }) => {
    const parsed = commentDraftSchema.safeParse({ text });

    expect(parsed.error?.issues).toMatchObject([
      { path: ['text'], message: 'Write 1 to 2000 characters.' },
    ]);
  });

  test.each([
    { parentCommentId: '501', why: 'that is a string' },
    { parentCommentId: 0, why: 'that is not positive' },
  ])('rejects a parent id $why', ({ parentCommentId }) => {
    expect(commentDraftSchema.safeParse({ text: 'Agreed', parentCommentId }).success).toBe(false);
  });
});

describe('commentEditSchema', () => {
  test('trims the text, and drops a parent id', () => {
    expect(commentEditSchema.parse({ text: '  Agreed \n', parentCommentId: 501 })).toEqual({
      text: 'Agreed',
    });
  });

  test('rejects an empty text, with the length it takes', () => {
    const parsed = commentEditSchema.safeParse({ text: '   ' });

    expect(parsed.error?.issues).toMatchObject([
      { path: ['text'], message: 'Write 1 to 2000 characters.' },
    ]);
  });
});

describe('commentPageSchema', () => {
  test('pages by 20 from the oldest comment by default', () => {
    expect(commentPageSchema.parse({})).toEqual({ limit: 20 });
  });

  test('takes after and limit from the query string', () => {
    expect(commentPageSchema.parse({ after: '520', limit: '50' })).toEqual({
      after: 520,
      limit: 50,
    });
  });

  test('rejects a limit over 50', () => {
    expect(commentPageSchema.safeParse({ limit: '51' }).success).toBe(false);
  });
});
