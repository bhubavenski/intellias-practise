import type Koa from 'koa';
import { err, ok } from 'neverthrow';
import request from 'supertest';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import { CONFIG } from '../../../config.ts';
import { createApp } from '../../../create-app.ts';
import { createAccessToken } from '../../auth/tokens.ts';
import type { Post } from '../post.schemas.ts';
import type { PostService } from '../post.service.ts';

const ivanId = 7;
const law = { id: 10, name: 'Law' };
const accessToken = createAccessToken(ivanId, CONFIG.JWT_PRIVATE_KEY);
const idempotencyKey = '8e03978e-40d5-43e8-bc93-6894a57f9324';
const post: Post = {
  id: 101,
  author: { id: ivanId, name: 'ivan', avatar: null },
  visibility: 'public',
  title: 'Finished Clean Code',
  summary: null,
  body: '',
  coverImage: null,
  book: null,
  tags: [law],
  likeCount: 3,
  commentCount: 1,
  likedByMe: false,
  isRepost: false,
  repostOf: null,
  repostCount: 0,
  createdAt: new Date('2026-10-19T09:30:00.000Z'),
  updatedAt: new Date('2026-10-19T09:30:00.000Z'),
};
const postJson = {
  ...post,
  createdAt: '2026-10-19T09:30:00.000Z',
  updatedAt: '2026-10-19T09:30:00.000Z',
};

let postService: Mocked<PostService>;
let app: ReturnType<Koa['callback']>;

beforeEach(() => {
  postService = {
    createPost: vi.fn(async () => ok({ post, isReplayed: false })),
    getPostBy: vi.fn(async () => ok(post)),
    changePost: vi.fn(async () => ok(post)),
    deletePost: vi.fn(async () => ok(undefined)),
    getPostsBy: vi.fn(async () => ok({ posts: [post], nextBefore: null })),
    countUserPosts: vi.fn(async () => ok({ tags: [{ tag: law, postCount: 2 }], books: [] })),
    likePost: vi.fn(async () => ok(undefined)),
    unlikePost: vi.fn(async () => ok(undefined)),
    checkPostReadable: vi.fn(),
    getFollowingFeedBy: vi.fn(async () => ok({ posts: [post], nextBefore: null })),
    getTrendingFeedBy: vi.fn(async () =>
      ok({ posts: [post], rankedAt: new Date('2026-10-20T09:30:00.000Z'), nextOffset: 20 })
    ),
  };
  app = createApp({ postService }).callback();
});

function asIvan(test: request.Test) {
  return test.set('Authorization', `Bearer ${accessToken}`);
}

function publishAsIvan() {
  return asIvan(request(app).post('/posts')).set('Idempotency-Key', idempotencyKey);
}

describe('POST /posts', () => {
  test('answers 201 with the post, published from the draft with its defaults', async () => {
    const response = await publishAsIvan().send({ title: ' Finished Clean Code ' });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ post: postJson });
    expect(response.headers['idempotent-replayed']).toBeUndefined();
    expect(postService.createPost).toHaveBeenCalledExactlyOnceWith(ivanId, idempotencyKey, {
      title: 'Finished Clean Code',
      summary: null,
      body: '',
      coverImageId: null,
      bookKey: null,
      tags: [],
      visibility: 'public',
      repostOfId: null,
    });
  });

  test('answers 201 with Idempotent-Replayed: true for a post that an earlier request with the key published', async () => {
    postService.createPost.mockImplementation(async () => ok({ post, isReplayed: true }));

    const response = await publishAsIvan().send({ title: 'Finished Clean Code' });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ post: postJson });
    expect(response.headers['idempotent-replayed']).toBe('true');
  });

  test("exposes Idempotent-Replayed to the docs site's origin", async () => {
    const response = await publishAsIvan()
      .set('Origin', CONFIG.DOCS_ORIGIN as string)
      .send({ title: 'Finished Clean Code' });

    expect(response.headers['access-control-expose-headers']).toContain('Idempotent-Replayed');
  });

  test.each([
    { case: 'without an Idempotency-Key', headers: {} },
    { case: "with an Idempotency-Key that isn't a UUID", headers: { 'Idempotency-Key': 'post-1' } },
  ])('answers 400 INVALID_HEADERS for a post $case, without publishing', async ({ headers }) => {
    const response = await asIvan(request(app).post('/posts'))
      .set(headers)
      .send({ title: 'Notes' });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      code: 'INVALID_HEADERS',
      issues: [expect.objectContaining({ path: ['idempotency-key'] })],
    });
    expect(postService.createPost).not.toHaveBeenCalled();
  });

  test('answers 400 INVALID_BODY for a post without a title, without publishing', async () => {
    const response = await publishAsIvan().send({ body: 'Notes' });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      code: 'INVALID_BODY',
      issues: [expect.objectContaining({ path: ['title'] })],
    });
    expect(postService.createPost).not.toHaveBeenCalled();
  });

  test.each([
    { error: 'UNKNOWN_IMAGE', status: 422, code: 'UNKNOWN_IMAGE' },
    { error: 'IMAGE_IN_USE', status: 409, code: 'IMAGE_IN_USE' },
    { error: 'USER_NOT_FOUND', status: 401, code: 'INVALID_ACCESS_TOKEN' },
    { error: 'UNKNOWN_BOOK', status: 422, code: 'UNKNOWN_BOOK' },
    { error: 'IMAGE_SERVICE_UNAVAILABLE', status: 503, code: 'IMAGE_SERVICE_UNAVAILABLE' },
  ] as const)(
    'answers $status $code when the service returns $error',
    async ({ error, status, code }) => {
      postService.createPost.mockImplementation(async () => err({ type: error }));

      const response = await publishAsIvan().send({ title: 'Notes' });

      expect(response.status).toBe(status);
      expect(response.body.code).toBe(code);
    }
  );

  test('answers 401 MISSING_ACCESS_TOKEN without a token, without publishing', async () => {
    const response = await request(app)
      .post('/posts')
      .set('Idempotency-Key', idempotencyKey)
      .send({ title: 'Notes' });

    expect(response.status).toBe(401);
    expect(postService.createPost).not.toHaveBeenCalled();
  });
});

describe('GET /posts/:id', () => {
  test('answers 200 with the post, as the signed-in user may read it', async () => {
    const response = await asIvan(request(app).get('/posts/101'));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ post: postJson });
    expect(postService.getPostBy).toHaveBeenCalledExactlyOnceWith(101, ivanId);
  });

  test('answers 404 POST_NOT_FOUND when the service finds no post', async () => {
    postService.getPostBy.mockImplementation(async () => err({ type: 'POST_NOT_FOUND' }));

    const response = await asIvan(request(app).get('/posts/101'));

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ code: 'POST_NOT_FOUND', message: 'Post not found' });
  });

  test.each(['first', '0', '2147483648'])(
    'answers 404 POST_NOT_FOUND for the id %s, without looking it up',
    async (id) => {
      const response = await asIvan(request(app).get(`/posts/${id}`));

      expect(response.status).toBe(404);
      expect(postService.getPostBy).not.toHaveBeenCalled();
    }
  );
});

describe('POST /posts, reposting', () => {
  test('passes repostOfId on to the service, and takes a repost without a title', async () => {
    const response = await publishAsIvan().send({ repostOfId: 90 });

    expect(response.status).toBe(201);
    expect(postService.createPost).toHaveBeenCalledWith(
      ivanId,
      idempotencyKey,
      expect.objectContaining({ title: null, repostOfId: 90 })
    );
  });

  test.each(['UNKNOWN_POST', 'NOT_REPOSTABLE'] as const)(
    'answers 422 %s when the service returns it',
    async (error) => {
      postService.createPost.mockImplementation(async () => err({ type: error }));

      const response = await publishAsIvan().send({ repostOfId: 90 });

      expect(response.status).toBe(422);
      expect(response.body.code).toBe(error);
    }
  );
});

describe('PATCH /posts/:id', () => {
  test('answers 400 INVALID_BODY with an issue on the title when the edit clears the title of a post', async () => {
    postService.changePost.mockImplementation(async () => err({ type: 'MISSING_TITLE' }));

    const response = await asIvan(request(app).patch('/posts/101')).send({ title: null });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      code: 'INVALID_BODY',
      message: 'Invalid body',
      issues: [{ code: 'custom', path: ['title'], message: 'Write a title.' }],
    });
  });

  test('answers 200 with the post, changed by only the fields that the body has', async () => {
    const response = await asIvan(request(app).patch('/posts/101')).send({
      title: 'Halfway through',
      visibility: 'private',
    });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ post: postJson });
    expect(postService.changePost).toHaveBeenCalledExactlyOnceWith(101, ivanId, {
      title: 'Halfway through',
      visibility: 'private',
    });
  });

  test("answers 403 NOT_POST_AUTHOR for another user's post", async () => {
    postService.changePost.mockImplementation(async () => err({ type: 'NOT_POST_AUTHOR' }));

    const response = await asIvan(request(app).patch('/posts/101')).send({ title: 'Mine now' });

    expect(response.status).toBe(403);
    expect(response.body).toEqual({
      code: 'NOT_POST_AUTHOR',
      message: 'Only the author may change the post',
    });
  });

  test("answers 503 IMAGE_SERVICE_UNAVAILABLE when media-service can't check the new cover", async () => {
    postService.changePost.mockImplementation(async () =>
      err({ type: 'IMAGE_SERVICE_UNAVAILABLE' })
    );

    const response = await asIvan(request(app).patch('/posts/101')).send({
      coverImageId: '7d3c1e2a-1b4f-4c8e-9a6d-5e2f3b4c5d6e',
    });

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      code: 'IMAGE_SERVICE_UNAVAILABLE',
      message: 'The images cannot be checked right now. Try again later.',
    });
  });
});

describe('DELETE /posts/:id', () => {
  test('answers 204 once the service deletes the post', async () => {
    const response = await asIvan(request(app).delete('/posts/101'));

    expect(response.status).toBe(204);
    expect(postService.deletePost).toHaveBeenCalledExactlyOnceWith(101, ivanId);
  });

  test("answers 403 NOT_POST_AUTHOR for another user's post", async () => {
    postService.deletePost.mockImplementation(async () => err({ type: 'NOT_POST_AUTHOR' }));

    const response = await asIvan(request(app).delete('/posts/101'));

    expect(response.status).toBe(403);
  });
});

describe('PUT and DELETE /posts/:id/like', () => {
  test('PUT answers 204 once the service adds the like', async () => {
    const response = await asIvan(request(app).put('/posts/101/like'));

    expect(response.status).toBe(204);
    expect(postService.likePost).toHaveBeenCalledExactlyOnceWith(101, ivanId);
  });

  test('DELETE answers 204 once the service removes the like', async () => {
    const response = await asIvan(request(app).delete('/posts/101/like'));

    expect(response.status).toBe(204);
    expect(postService.unlikePost).toHaveBeenCalledExactlyOnceWith(101, ivanId);
  });

  test('PUT answers 404 POST_NOT_FOUND for a post the user may not read', async () => {
    postService.likePost.mockImplementation(async () => err({ type: 'POST_NOT_FOUND' }));

    const response = await asIvan(request(app).put('/posts/101/like'));

    expect(response.status).toBe(404);
  });

  test('PUT answers 401 INVALID_ACCESS_TOKEN for a valid token whose user no longer exists', async () => {
    postService.likePost.mockImplementation(async () => err({ type: 'USER_NOT_FOUND' }));

    const response = await asIvan(request(app).put('/posts/101/like'));

    expect(response.status).toBe(401);
    expect(response.body.code).toBe('INVALID_ACCESS_TOKEN');
  });
});

describe('GET /users/:id/posts', () => {
  test('answers 200 with a page of the wall, 20 posts from the newest without filters by default', async () => {
    const response = await asIvan(request(app).get('/users/8/posts'));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ posts: [postJson], nextBefore: null });
    expect(postService.getPostsBy).toHaveBeenCalledExactlyOnceWith(8, ivanId, {
      match: { query: undefined, tagIds: [], bookKey: undefined, areas: [] },
      visibilities: [],
      limit: 20,
    });
  });

  test('passes the filters, with repeated tags, areas and visibilities as lists, before and limit', async () => {
    const filters = new URLSearchParams([
      ['tagId', '3'],
      ['tagId', '4'],
      ['bookKey', 'OL17618370W'],
      ['area', 'frontend'],
      ['area', 'mobile'],
      ['visibility', 'followers'],
      ['visibility', 'private'],
      ['type', 'original'],
      ['before', '120'],
      ['limit', '5'],
    ]);

    await asIvan(request(app).get(`/users/8/posts?${filters}`));

    expect(postService.getPostsBy).toHaveBeenCalledExactlyOnceWith(8, ivanId, {
      match: {
        query: undefined,
        tagIds: [3, 4],
        bookKey: 'OL17618370W',
        areas: ['frontend', 'mobile'],
      },
      visibilities: ['followers', 'private'],
      type: 'original',
      before: 120,
      limit: 5,
    });
  });

  test.each<{ param: string; value: string }>([
    { param: 'limit', value: '51' },
    { param: 'visibility', value: 'friends' },
    { param: 'type', value: 'quote' },
    { param: 'area', value: 'cooking' },
  ])('answers 400 INVALID_QUERY for $param=$value, without listing', async ({ param, value }) => {
    const response = await asIvan(request(app).get('/users/8/posts').query({ [param]: value }));

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('INVALID_QUERY');
    expect(postService.getPostsBy).not.toHaveBeenCalled();
  });

  test('answers 404 USER_NOT_FOUND for a user that does not exist', async () => {
    postService.getPostsBy.mockImplementation(async () => err({ type: 'USER_NOT_FOUND' }));

    const response = await asIvan(request(app).get('/users/8/posts'));

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ code: 'USER_NOT_FOUND', message: 'User not found' });
  });
});

describe('GET /users/:id/posts/counts', () => {
  test("answers 200 with the counts of the wall's tags and books, without filters by default", async () => {
    const response = await asIvan(request(app).get('/users/8/posts/counts'));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ tags: [{ tag: law, postCount: 2 }], books: [] });
    expect(postService.countUserPosts).toHaveBeenCalledExactlyOnceWith(8, ivanId, {
      match: { query: undefined, tagIds: [], bookKey: undefined, areas: [] },
      visibilities: [],
    });
  });

  test('passes the filters of the wall, without a page', async () => {
    const filters = new URLSearchParams([
      ['tagId', '3'],
      ['bookKey', 'OL17618370W'],
      ['area', 'frontend'],
      ['visibility', 'private'],
      ['type', 'repost'],
      ['before', '120'],
    ]);

    await asIvan(request(app).get(`/users/8/posts/counts?${filters}`));

    expect(postService.countUserPosts).toHaveBeenCalledExactlyOnceWith(8, ivanId, {
      match: { query: undefined, tagIds: [3], bookKey: 'OL17618370W', areas: ['frontend'] },
      visibilities: ['private'],
      type: 'repost',
    });
  });

  test('answers 400 INVALID_QUERY for type=quote, without counting', async () => {
    const response = await asIvan(
      request(app).get('/users/8/posts/counts').query({ type: 'quote' })
    );

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('INVALID_QUERY');
    expect(postService.countUserPosts).not.toHaveBeenCalled();
  });

  test('answers 404 USER_NOT_FOUND for a user that does not exist', async () => {
    postService.countUserPosts.mockImplementation(async () => err({ type: 'USER_NOT_FOUND' }));

    const response = await asIvan(request(app).get('/users/8/posts/counts'));

    expect(response.status).toBe(404);
    expect(response.body.code).toBe('USER_NOT_FOUND');
  });
});

describe('GET /feed/following', () => {
  test('answers 200 with a page of the feed, 20 posts of all time without filters by default', async () => {
    const response = await asIvan(request(app).get('/feed/following'));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ posts: [postJson], nextBefore: null });
    expect(postService.getFollowingFeedBy).toHaveBeenCalledExactlyOnceWith(ivanId, {
      match: { query: undefined, tagIds: [], bookKey: undefined, areas: [] },
      period: 'all',
      limit: 20,
    });
  });

  test('passes the filters, with the query normalized and repeated tags and areas as lists', async () => {
    const filters = new URLSearchParams([
      ['query', ' Clean  Code '],
      ['tagId', '3'],
      ['tagId', '4'],
      ['bookKey', 'OL17618370W'],
      ['area', 'frontend'],
      ['area', 'mobile'],
      ['period', 'month'],
      ['before', '120'],
      ['limit', '5'],
    ]);

    await asIvan(request(app).get(`/feed/following?${filters}`));

    expect(postService.getFollowingFeedBy).toHaveBeenCalledExactlyOnceWith(ivanId, {
      match: {
        query: 'clean code',
        tagIds: [3, 4],
        bookKey: 'OL17618370W',
        areas: ['frontend', 'mobile'],
      },
      period: 'month',
      before: 120,
      limit: 5,
    });
  });

  test.each<{ param: string; value: string }>([
    { param: 'period', value: 'decade' },
    { param: 'area', value: 'cooking' },
    { param: 'bookKey', value: 'clean-code' },
    { param: 'query', value: 'a' },
    { param: 'tagId', value: '0' },
  ])('answers 400 INVALID_QUERY for $param=$value, without listing', async ({ param, value }) => {
    const response = await asIvan(request(app).get('/feed/following').query({ [param]: value }));

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('INVALID_QUERY');
    expect(postService.getFollowingFeedBy).not.toHaveBeenCalled();
  });

  test('answers 401 MISSING_ACCESS_TOKEN without an Authorization header', async () => {
    const response = await request(app).get('/feed/following');

    expect(response.status).toBe(401);
    expect(response.body.code).toBe('MISSING_ACCESS_TOKEN');
  });
});

describe('GET /feed/trending', () => {
  test('answers 200 with a page of the feed, 20 posts of the last week from the first by default', async () => {
    const response = await asIvan(request(app).get('/feed/trending'));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      posts: [postJson],
      rankedAt: '2026-10-20T09:30:00.000Z',
      nextOffset: 20,
    });
    expect(postService.getTrendingFeedBy).toHaveBeenCalledExactlyOnceWith(ivanId, {
      match: { query: undefined, tagIds: [], bookKey: undefined, areas: [] },
      period: 'week',
      offset: 0,
      limit: 20,
    });
  });

  test('passes rankedAt as a date, with the offset and the period', async () => {
    await asIvan(
      request(app)
        .get('/feed/trending')
        .query({ rankedAt: '2026-10-20T11:30:00+02:00', offset: '20', period: 'all' })
    );

    expect(postService.getTrendingFeedBy).toHaveBeenCalledWith(
      ivanId,
      expect.objectContaining({
        rankedAt: new Date('2026-10-20T09:30:00.000Z'),
        offset: 20,
        period: 'all',
      })
    );
  });

  test.each<{ param: string; value: string }>([
    { param: 'rankedAt', value: 'yesterday' },
    { param: 'offset', value: '-1' },
    { param: 'limit', value: '51' },
  ])('answers 400 INVALID_QUERY for $param=$value, without listing', async ({ param, value }) => {
    const response = await asIvan(request(app).get('/feed/trending').query({ [param]: value }));

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('INVALID_QUERY');
    expect(postService.getTrendingFeedBy).not.toHaveBeenCalled();
  });
});

describe("an id that isn't a number", () => {
  test.each([
    {
      route: 'PATCH /posts/abc',
      code: 'POST_NOT_FOUND',
      send: () => asIvan(request(app).patch('/posts/abc')).send({ title: 'Clean Code' }),
    },
    {
      route: 'DELETE /posts/abc',
      code: 'POST_NOT_FOUND',
      send: () => asIvan(request(app).delete('/posts/abc')),
    },
    {
      route: 'PUT /posts/abc/like',
      code: 'POST_NOT_FOUND',
      send: () => asIvan(request(app).put('/posts/abc/like')),
    },
    {
      route: 'DELETE /posts/abc/like',
      code: 'POST_NOT_FOUND',
      send: () => asIvan(request(app).delete('/posts/abc/like')),
    },
    {
      route: 'GET /users/abc/posts',
      code: 'USER_NOT_FOUND',
      send: () => asIvan(request(app).get('/users/abc/posts')),
    },
    {
      route: 'GET /users/abc/posts/counts',
      code: 'USER_NOT_FOUND',
      send: () => asIvan(request(app).get('/users/abc/posts/counts')),
    },
  ])('$route answers 404 $code without calling the service', async ({ send, code }) => {
    const response = await send();

    expect(response.status).toBe(404);
    expect(response.body.code).toBe(code);
    for (const method of Object.values(postService)) expect(method).not.toHaveBeenCalled();
  });
});
