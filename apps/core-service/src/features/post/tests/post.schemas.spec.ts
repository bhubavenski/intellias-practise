import { describe, expect, test } from 'vitest';
import {
  newPostSchema,
  postChangesSchema,
  postDraftSchema,
  wallQuerySchema,
  type PostMatch,
} from '../post.schemas.ts';

const coverImageId = '0b7e2f4e-6f6c-4a5e-9d55-3c1f2a8b9e01';

function issuesOf(body: unknown) {
  return postDraftSchema.safeParse(body).error?.issues ?? [];
}

describe('postDraftSchema', () => {
  test('makes a public post of a title alone, trimmed, without a summary, a body, a cover and tags', () => {
    expect(postDraftSchema.parse({ title: '  Finished Clean Code \n' })).toEqual({
      title: 'Finished Clean Code',
      summary: null,
      body: '',
      coverImageId: null,
      bookKey: null,
      tags: [],
      visibility: 'public',
    });
  });

  test('trims the summary and the body', () => {
    expect(
      postDraftSchema.parse({ title: 'Clean Code', summary: ' On names ', body: ' Notes \n' })
    ).toMatchObject({ summary: 'On names', body: 'Notes' });
  });

  test('stores a summary that is empty once trimmed as null', () => {
    expect(postDraftSchema.parse({ title: 'Clean Code', summary: '   ' }).summary).toBeNull();
  });

  test('takes a draft without a title, which the post service checks', () => {
    expect(postDraftSchema.parse({ body: 'Notes' }).title).toBeNull();
  });

  test.each([
    { field: 'title', max: 150, message: 'Write 1 to 150 characters.' },
    { field: 'summary', max: 300, message: 'Write up to 300 characters.' },
    { field: 'body', max: 10000, message: 'Write up to 10000 characters.' },
  ])('takes a $field of $max characters, and rejects one more', ({ field, max, message }) => {
    const longest = { title: 'Clean Code', [field]: 'a'.repeat(max) };
    const tooLong = { title: 'Clean Code', [field]: 'a'.repeat(max + 1) };

    expect(postDraftSchema.safeParse(longest).success).toBe(true);
    expect(issuesOf(tooLong)).toMatchObject([{ path: [field], message }]);
  });

  test('rejects a title that is empty once trimmed, with the length it takes', () => {
    expect(issuesOf({ title: '   ' })).toMatchObject([
      { path: ['title'], message: 'Write 1 to 150 characters.' },
    ]);
  });

  test('rejects 6 tags, with the limit of 5', () => {
    const tags = ['law', 'ethics', 'history', 'logic', 'rhetoric', 'politics'];

    expect(issuesOf({ title: 'Notes', tags })).toMatchObject([
      { path: ['tags'], message: 'Add up to 5 tags.' },
    ]);
  });

  test.each([
    {
      body: { title: 'Notes', visibility: 'friends' },
      why: 'a visibility other than public, followers or private',
    },
    { body: { title: 'Notes', coverImageId: 'cover.jpg' }, why: 'a cover id that is not a UUID' },
    { body: { title: 'Notes', tags: ['  '] }, why: 'a tag that is empty once trimmed' },
    { body: { title: 'Notes', bookKey: 'OL1A' }, why: "a book key that isn't a work's" },
  ])('rejects a draft with $why', ({ body }) => {
    expect(postDraftSchema.safeParse(body).success).toBe(false);
  });
});

describe('newPostSchema', () => {
  test('makes a post that reposts nothing by default', () => {
    expect(newPostSchema.parse({ title: 'Notes' }).repostOfId).toBeNull();
  });

  test('takes a repost without a title', () => {
    expect(newPostSchema.parse({ repostOfId: 101 })).toMatchObject({
      title: null,
      repostOfId: 101,
    });
  });

  test('rejects a new post without a title that is not a repost, with an issue on the title', () => {
    expect(newPostSchema.safeParse({ body: 'Notes', coverImageId }).error?.issues).toMatchObject([
      { path: ['title'], message: 'Write a title.' },
    ]);
  });
});

describe('postChangesSchema', () => {
  test('takes an edit of the title alone, without filling in the fields it leaves out', () => {
    expect(postChangesSchema.parse({ title: '  Halfway through \n' })).toEqual({
      title: 'Halfway through',
    });
  });

  test('keeps null for a field that the edit clears', () => {
    expect(postChangesSchema.parse({ title: null, coverImageId: null, bookKey: null })).toEqual({
      title: null,
      coverImageId: null,
      bookKey: null,
    });
  });

  test('checks the fields that the edit has as a draft does', () => {
    expect(postChangesSchema.safeParse({ title: '   ' }).error?.issues).toMatchObject([
      { path: ['title'], message: 'Write 1 to 150 characters.' },
    ]);
  });
});

describe('wallQuerySchema', () => {
  const noMatch: PostMatch = { query: undefined, tagIds: [], bookKey: undefined, areas: [] };

  test('pages by 20 from the newest post, without filters, by default', () => {
    expect(wallQuerySchema.parse({})).toEqual({ match: noMatch, visibilities: [], limit: 20 });
  });

  test('takes the filters and the page from the query string, with a single tag, area and visibility as lists', () => {
    const params = {
      tagId: '3',
      bookKey: 'OL17618370W',
      area: 'frontend',
      visibility: 'private',
      type: 'repost',
      before: '120',
      limit: '50',
    };

    expect(wallQuerySchema.parse(params)).toEqual({
      match: { ...noMatch, tagIds: [3], bookKey: 'OL17618370W', areas: ['frontend'] },
      visibilities: ['private'],
      type: 'repost',
      before: 120,
      limit: 50,
    });
  });

  test.each([
    { params: { limit: '51' }, why: 'a limit over 50' },
    { params: { limit: '0' }, why: 'a limit under 1' },
    { params: { before: '0' }, why: 'a before that is not positive' },
    { params: { before: 'last' }, why: 'a before that is not a number' },
    { params: { visibility: 'friends' }, why: 'a visibility that does not exist' },
    { params: { type: 'quote' }, why: 'a type that does not exist' },
  ])('rejects $why', ({ params }) => {
    expect(wallQuerySchema.safeParse(params).success).toBe(false);
  });
});
