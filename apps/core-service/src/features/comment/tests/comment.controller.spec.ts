import type Koa from 'koa';
import { err, ok } from 'neverthrow';
import request from 'supertest';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import { CONFIG } from '../../../config.ts';
import { createApp } from '../../../create-app.ts';
import { createAccessToken } from '../../auth/tokens.ts';
import type { Comment } from '../comment.schemas.ts';
import type { CommentService } from '../comment.service.ts';

const ivanId = 7;
const accessToken = createAccessToken(ivanId, CONFIG.JWT_PRIVATE_KEY);
const comment: Comment = {
  id: 501,
  postId: 101,
  author: { id: ivanId, name: 'ivan', avatar: null },
  text: 'Agreed',
  parentCommentId: null,
  replyCount: 0,
  likeCount: 0,
  likedByMe: false,
  createdAt: new Date('2026-10-19T10:05:00.000Z'),
};
const commentJson = { ...comment, createdAt: '2026-10-19T10:05:00.000Z' };

let commentService: Mocked<CommentService>;
let app: ReturnType<Koa['callback']>;

beforeEach(() => {
  commentService = {
    createComment: vi.fn(async () => ok(comment)),
    getCommentsBy: vi.fn(async () => ok({ comments: [comment], nextAfter: null })),
    getRepliesBy: vi.fn(async () => ok({ comments: [], nextAfter: null })),
    likeComment: vi.fn(async () => ok(undefined)),
    unlikeComment: vi.fn(async () => ok(undefined)),
    replaceComment: vi.fn(async () => ok(comment)),
    deleteComment: vi.fn(async () => ok(undefined)),
  };
  app = createApp({ commentService }).callback();
});

function asIvan(test: request.Test) {
  return test.set('Authorization', `Bearer ${accessToken}`);
}

describe('POST /posts/:id/comments', () => {
  test('answers 201 with the comment, written from the trimmed draft', async () => {
    const response = await asIvan(request(app).post('/posts/101/comments')).send({
      text: ' Agreed ',
    });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ comment: commentJson });
    expect(commentService.createComment).toHaveBeenCalledExactlyOnceWith(101, ivanId, {
      text: 'Agreed',
      parentCommentId: null,
    });
  });

  test('answers 400 INVALID_BODY for an empty text, without writing', async () => {
    const response = await asIvan(request(app).post('/posts/101/comments')).send({ text: ' ' });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('INVALID_BODY');
    expect(commentService.createComment).not.toHaveBeenCalled();
  });

  test.each([
    { error: 'POST_NOT_FOUND', status: 404, code: 'POST_NOT_FOUND' },
    { error: 'UNKNOWN_COMMENT', status: 422, code: 'UNKNOWN_COMMENT' },
    { error: 'REPLY_TO_REPLY', status: 422, code: 'REPLY_TO_REPLY' },
    { error: 'USER_NOT_FOUND', status: 401, code: 'INVALID_ACCESS_TOKEN' },
  ] as const)(
    'answers $status $code when the service returns $error',
    async ({ error, status, code }) => {
      commentService.createComment.mockImplementation(async () => err({ type: error }));

      const response = await asIvan(request(app).post('/posts/101/comments')).send({
        text: 'Agreed',
      });

      expect(response.status).toBe(status);
      expect(response.body.code).toBe(code);
    }
  );
});

describe('GET /posts/:id/comments', () => {
  test('answers 200 with a page of the comments, 20 from the oldest by default', async () => {
    const response = await asIvan(request(app).get('/posts/101/comments'));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ comments: [commentJson], nextAfter: null });
    expect(commentService.getCommentsBy).toHaveBeenCalledExactlyOnceWith(101, ivanId, {
      limit: 20,
    });
  });

  test('answers 404 POST_NOT_FOUND for an id that is not a positive integer', async () => {
    const response = await asIvan(request(app).get('/posts/first/comments'));

    expect(response.status).toBe(404);
    expect(commentService.getCommentsBy).not.toHaveBeenCalled();
  });
});

describe('PUT /comments/:id', () => {
  test('answers 200 with the comment, edited from the trimmed text', async () => {
    const response = await asIvan(request(app).put('/comments/501')).send({ text: ' Agreed ' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ comment: commentJson });
    expect(commentService.replaceComment).toHaveBeenCalledExactlyOnceWith(501, ivanId, {
      text: 'Agreed',
    });
  });

  test('answers 400 INVALID_BODY for an empty text, without editing', async () => {
    const response = await asIvan(request(app).put('/comments/501')).send({ text: ' ' });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('INVALID_BODY');
    expect(commentService.replaceComment).not.toHaveBeenCalled();
  });

  test.each([
    { error: 'NOT_COMMENT_AUTHOR', status: 403 },
    { error: 'COMMENT_NOT_FOUND', status: 404 },
  ] as const)('answers $status $error when the service returns it', async ({ error, status }) => {
    commentService.replaceComment.mockImplementation(async () => err({ type: error }));

    const response = await asIvan(request(app).put('/comments/501')).send({ text: 'Agreed' });

    expect(response.status).toBe(status);
    expect(response.body.code).toBe(error);
  });

  test('answers 404 COMMENT_NOT_FOUND for an id that is not a positive integer', async () => {
    const response = await asIvan(request(app).put('/comments/first')).send({ text: 'Agreed' });

    expect(response.status).toBe(404);
    expect(commentService.replaceComment).not.toHaveBeenCalled();
  });
});

describe('DELETE /comments/:id', () => {
  test('answers 204 once the service deletes the comment', async () => {
    const response = await asIvan(request(app).delete('/comments/501'));

    expect(response.status).toBe(204);
    expect(commentService.deleteComment).toHaveBeenCalledExactlyOnceWith(501, ivanId);
  });

  test.each([
    { error: 'NOT_COMMENT_AUTHOR', status: 403 },
    { error: 'COMMENT_NOT_FOUND', status: 404 },
  ] as const)('answers $status $error when the service returns it', async ({ error, status }) => {
    commentService.deleteComment.mockImplementation(async () => err({ type: error }));

    const response = await asIvan(request(app).delete('/comments/501'));

    expect(response.status).toBe(status);
    expect(response.body.code).toBe(error);
  });
});

describe('GET /comments/:id/replies', () => {
  test('passes after and limit from the query string', async () => {
    await asIvan(request(app).get('/comments/501/replies').query({ after: '600', limit: '5' }));

    expect(commentService.getRepliesBy).toHaveBeenCalledExactlyOnceWith(501, ivanId, {
      after: 600,
      limit: 5,
    });
  });

  test('answers 404 COMMENT_NOT_FOUND when the service finds no comment', async () => {
    commentService.getRepliesBy.mockImplementation(async () => err({ type: 'COMMENT_NOT_FOUND' }));

    const response = await asIvan(request(app).get('/comments/501/replies'));

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ code: 'COMMENT_NOT_FOUND', message: 'Comment not found' });
  });
});

describe('PUT and DELETE /comments/:id/like', () => {
  test('answer 204 once the service adds and removes the like', async () => {
    const liked = await asIvan(request(app).put('/comments/501/like'));
    const unliked = await asIvan(request(app).delete('/comments/501/like'));

    expect(liked.status).toBe(204);
    expect(unliked.status).toBe(204);
    expect(commentService.likeComment).toHaveBeenCalledExactlyOnceWith(501, ivanId);
    expect(commentService.unlikeComment).toHaveBeenCalledExactlyOnceWith(501, ivanId);
  });
});

describe("an id that isn't a number", () => {
  test.each([
    {
      route: 'POST /posts/abc/comments',
      code: 'POST_NOT_FOUND',
      send: () => asIvan(request(app).post('/posts/abc/comments')).send({ text: 'Agreed' }),
    },
    {
      route: 'DELETE /comments/abc',
      code: 'COMMENT_NOT_FOUND',
      send: () => asIvan(request(app).delete('/comments/abc')),
    },
    {
      route: 'GET /comments/abc/replies',
      code: 'COMMENT_NOT_FOUND',
      send: () => asIvan(request(app).get('/comments/abc/replies')),
    },
    {
      route: 'PUT /comments/abc/like',
      code: 'COMMENT_NOT_FOUND',
      send: () => asIvan(request(app).put('/comments/abc/like')),
    },
    {
      route: 'DELETE /comments/abc/like',
      code: 'COMMENT_NOT_FOUND',
      send: () => asIvan(request(app).delete('/comments/abc/like')),
    },
  ])('$route answers 404 $code without calling the service', async ({ send, code }) => {
    const response = await send();

    expect(response.status).toBe(404);
    expect(response.body.code).toBe(code);
    for (const method of Object.values(commentService)) expect(method).not.toHaveBeenCalled();
  });
});

describe('a page query', () => {
  test('GET /posts/:id/comments answers 400 INVALID_QUERY for a limit over 50, without reading', async () => {
    const response = await asIvan(request(app).get('/posts/101/comments')).query({ limit: '51' });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('INVALID_QUERY');
    expect(commentService.getCommentsBy).not.toHaveBeenCalled();
  });
});
