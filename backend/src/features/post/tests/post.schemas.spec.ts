import { describe, expect, test } from 'vitest';
import { newPostSchema, postDraftSchema, wallQuerySchema } from '../post.schemas.ts';

const coverImageId = '0b7e2f4e-6f6c-4a5e-9d55-3c1f2a8b9e01';

function issuesOf(body: unknown) {
  return postDraftSchema.safeParse(body).error?.issues ?? [];
}

describe('postDraftSchema', () => {
  test('makes a public post without a cover and tags of a text alone, trimmed', () => {
    expect(postDraftSchema.parse({ text: '  Finished Clean Code \n' })).toEqual({
      text: 'Finished Clean Code',
      coverImageId: null,
      bookKey: null,
      tags: [],
      visibility: 'public',
    });
  });

  test('takes a cover without a text', () => {
    expect(postDraftSchema.parse({ text: '', coverImageId }).coverImageId).toBe(coverImageId);
  });

  test('takes a draft with neither a text nor a cover, which the post service checks', () => {
    expect(postDraftSchema.safeParse({ text: '   ' }).success).toBe(true);
  });

  test('takes 5000 characters, and rejects 5001', () => {
    expect(postDraftSchema.safeParse({ text: 'a'.repeat(5000) }).success).toBe(true);
    expect(issuesOf({ text: 'a'.repeat(5001) })).toMatchObject([
      { path: ['text'], message: 'Write up to 5000 characters.' },
    ]);
  });

  test('rejects 6 tags, with the limit of 5', () => {
    const tags = ['law', 'ethics', 'history', 'logic', 'rhetoric', 'politics'];

    expect(issuesOf({ text: 'Notes', tags })).toMatchObject([
      { path: ['tags'], message: 'Add up to 5 tags.' },
    ]);
  });

  test.each([
    {
      body: { text: 'Notes', visibility: 'followers' },
      why: 'a visibility other than public or private',
    },
    { body: { text: 'Notes', coverImageId: 'cover.jpg' }, why: 'a cover id that is not a UUID' },
    { body: { text: 'Notes', tags: ['  '] }, why: 'a tag that is empty once trimmed' },
    { body: { text: 'Notes', bookKey: 'OL1A' }, why: "a book key that isn't a work's" },
    { body: {}, why: 'no text' },
  ])('rejects a draft with $why', ({ body }) => {
    expect(postDraftSchema.safeParse(body).success).toBe(false);
  });
});

describe('newPostSchema', () => {
  test('makes a post that reposts nothing by default', () => {
    expect(newPostSchema.parse({ text: 'Notes' }).repostOfId).toBeNull();
  });

  test('takes a repost without a text or a cover', () => {
    expect(newPostSchema.parse({ text: '', repostOfId: 101 }).repostOfId).toBe(101);
  });

  test('rejects a new post with neither a text, a cover nor a repost, with an issue on the text', () => {
    expect(newPostSchema.safeParse({ text: '   ' }).error?.issues).toMatchObject([
      { path: ['text'], message: 'Write a text or add a cover.' },
    ]);
  });
});

describe('wallQuerySchema', () => {
  test('pages by 20 from the newest post by default', () => {
    expect(wallQuerySchema.parse({})).toEqual({ limit: 20 });
  });

  test('takes before and limit from the query string', () => {
    expect(wallQuerySchema.parse({ before: '120', limit: '50' })).toEqual({
      before: 120,
      limit: 50,
    });
  });

  test.each([
    { params: { limit: '51' }, why: 'a limit over 50' },
    { params: { limit: '0' }, why: 'a limit under 1' },
    { params: { before: '0' }, why: 'a before that is not positive' },
    { params: { before: 'last' }, why: 'a before that is not a number' },
  ])('rejects $why', ({ params }) => {
    expect(wallQuerySchema.safeParse(params).success).toBe(false);
  });
});
