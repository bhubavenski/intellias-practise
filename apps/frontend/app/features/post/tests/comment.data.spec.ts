import { afterEach, describe, expect, test, vi } from 'vitest';
import { setAccessToken } from '~/api/client';
import { fetchAnswering, jsonResponse } from '~/tests/fake-fetch';
import {
  addComment,
  editComment,
  fetchComments,
  fetchReplies,
  removeComment,
  setCommentLiked,
} from '../comment.data';
import { makeComment } from './make-comment';

afterEach(() => {
  vi.unstubAllGlobals();
  setAccessToken(undefined);
});

function requestOf(fetch: ReturnType<typeof fetchAnswering>) {
  return fetch.mock.calls[0]![0] as Request;
}

describe('fetchComments', () => {
  test('sends GET /posts/{id}/comments with the access token as a bearer token', async () => {
    setAccessToken('access-token');
    const fetch = fetchAnswering(jsonResponse(200, { comments: [], nextAfter: null }));

    await fetchComments(101, undefined);

    const request = requestOf(fetch);
    expect({
      url: request.url,
      method: request.method,
      authorization: request.headers.get('Authorization'),
    }).toEqual({
      url: 'http://localhost:3000/api/posts/101/comments',
      method: 'GET',
      authorization: 'Bearer access-token',
    });
  });

  test('asks for the comments after the one given', async () => {
    const fetch = fetchAnswering(jsonResponse(200, { comments: [], nextAfter: null }));

    await fetchComments(101, 520);

    expect(requestOf(fetch).url).toBe('http://localhost:3000/api/posts/101/comments?after=520');
  });

  test('returns the page of a 200', async () => {
    const page = { comments: [makeComment(1)], nextAfter: 1 };
    fetchAnswering(jsonResponse(200, page));

    const result = await fetchComments(101, undefined);

    expect(result._unsafeUnwrap()).toEqual(page);
  });

  test('returns the error body of a 404', async () => {
    const body = { code: 'POST_NOT_FOUND', message: 'Post not found' };
    fetchAnswering(jsonResponse(404, body));

    const result = await fetchComments(101, undefined);

    expect(result._unsafeUnwrapErr()).toEqual(body);
  });
});

describe('fetchReplies', () => {
  test('sends GET /comments/{id}/replies after the reply given', async () => {
    const fetch = fetchAnswering(jsonResponse(200, { comments: [], nextAfter: null }));

    await fetchReplies(5, 6);

    const request = requestOf(fetch);
    expect({ url: request.url, method: request.method }).toEqual({
      url: 'http://localhost:3000/api/comments/5/replies?after=6',
      method: 'GET',
    });
  });
});

describe('addComment', () => {
  test('sends POST /posts/{id}/comments with the text and the comment replied to', async () => {
    const fetch = fetchAnswering(jsonResponse(201, { comment: makeComment(6) }));

    await addComment(101, { text: 'Agreed', parentCommentId: 5 });

    const request = requestOf(fetch);
    expect({
      url: request.url,
      method: request.method,
      body: await request.json(),
    }).toEqual({
      url: 'http://localhost:3000/api/posts/101/comments',
      method: 'POST',
      body: { text: 'Agreed', parentCommentId: 5 },
    });
  });

  test('returns the comment of a 201', async () => {
    const comment = makeComment(6);
    fetchAnswering(jsonResponse(201, { comment }));

    const result = await addComment(101, { text: 'Agreed', parentCommentId: null });

    expect(result._unsafeUnwrap()).toEqual(comment);
  });

  test('returns REPLY_TO_REPLY of a 422', async () => {
    const body = { code: 'REPLY_TO_REPLY', message: 'A reply can not be replied to' };
    fetchAnswering(jsonResponse(422, body));

    const result = await addComment(101, { text: 'Agreed', parentCommentId: 6 });

    expect(result._unsafeUnwrapErr()).toEqual(body);
  });
});

describe('editComment', () => {
  test('sends PUT /comments/{id} with the new text', async () => {
    const fetch = fetchAnswering(jsonResponse(200, { comment: makeComment(5) }));

    await editComment(5, 'Changed my mind');

    const request = requestOf(fetch);
    expect({ url: request.url, method: request.method, body: await request.json() }).toEqual({
      url: 'http://localhost:3000/api/comments/5',
      method: 'PUT',
      body: { text: 'Changed my mind' },
    });
  });

  test('returns the comment of a 200', async () => {
    const comment = makeComment(5, { text: 'Changed my mind' });
    fetchAnswering(jsonResponse(200, { comment }));

    const result = await editComment(5, 'Changed my mind');

    expect(result._unsafeUnwrap()).toEqual(comment);
  });

  test('returns NOT_COMMENT_AUTHOR of a 403', async () => {
    const body = { code: 'NOT_COMMENT_AUTHOR', message: 'Only the author may change the comment' };
    fetchAnswering(jsonResponse(403, body));

    const result = await editComment(5, 'Changed my mind');

    expect(result._unsafeUnwrapErr()).toEqual(body);
  });
});

describe('removeComment', () => {
  test('sends DELETE /comments/{id}', async () => {
    const fetch = fetchAnswering(new Response(null, { status: 204 }));

    const result = await removeComment(5);

    const request = requestOf(fetch);
    expect({ url: request.url, method: request.method }).toEqual({
      url: 'http://localhost:3000/api/comments/5',
      method: 'DELETE',
    });
    expect(result.isOk()).toBe(true);
  });

  test('returns COMMENT_NOT_FOUND of a 404', async () => {
    const body = { code: 'COMMENT_NOT_FOUND', message: 'Comment not found' };
    fetchAnswering(jsonResponse(404, body));

    const result = await removeComment(5);

    expect(result._unsafeUnwrapErr()).toEqual(body);
  });
});

describe('setCommentLiked', () => {
  test('sends PUT /comments/{id}/like to like a comment', async () => {
    const fetch = fetchAnswering(new Response(null, { status: 204 }));

    const result = await setCommentLiked(5, true);

    const request = requestOf(fetch);
    expect({ url: request.url, method: request.method }).toEqual({
      url: 'http://localhost:3000/api/comments/5/like',
      method: 'PUT',
    });
    expect(result.isOk()).toBe(true);
  });

  test('sends DELETE /comments/{id}/like to take a like back', async () => {
    const fetch = fetchAnswering(new Response(null, { status: 204 }));

    await setCommentLiked(5, false);

    expect(requestOf(fetch).method).toBe('DELETE');
  });
});
