import { afterEach, describe, expect, test, vi } from 'vitest';
import { setAccessToken } from '~/api/client';
import { fetchAnswering, jsonResponse } from '~/tests/fake-fetch';
import { fetchPost, repostPost, setPostLiked } from '../post.data';
import { makePost } from './make-post';

afterEach(() => {
  vi.unstubAllGlobals();
  setAccessToken(undefined);
});

describe('fetchPost', () => {
  test('sends GET /posts/{id} with the access token as a bearer token', async () => {
    setAccessToken('access-token');
    const fetch = fetchAnswering(jsonResponse(200, { post: makePost(101, 'Finished Clean Code') }));

    await fetchPost(101);

    const request = fetch.mock.calls[0]![0] as Request;
    expect({
      url: request.url,
      method: request.method,
      authorization: request.headers.get('Authorization'),
    }).toEqual({
      url: 'http://localhost:3000/posts/101',
      method: 'GET',
      authorization: 'Bearer access-token',
    });
  });

  test('returns the post of a 200', async () => {
    const post = makePost(101, 'Finished Clean Code');
    fetchAnswering(jsonResponse(200, { post }));

    const result = await fetchPost(101);

    expect(result._unsafeUnwrap()).toEqual(post);
  });

  test('returns the error body of a 404', async () => {
    const body = { code: 'POST_NOT_FOUND', message: 'Post not found' };
    fetchAnswering(jsonResponse(404, body));

    const result = await fetchPost(101);

    expect(result._unsafeUnwrapErr()).toEqual(body);
  });
});

describe('repostPost', () => {
  test('sends POST /posts with the post id as repostOfId', async () => {
    const fetch = fetchAnswering(jsonResponse(201, { post: makePost(102, 'Finished Clean Code') }));

    await repostPost(101);

    const request = fetch.mock.calls[0]![0] as Request;
    expect({
      url: request.url,
      method: request.method,
      body: await request.text(),
    }).toEqual({
      url: 'http://localhost:3000/posts',
      method: 'POST',
      body: JSON.stringify({ repostOfId: 101 }),
    });
  });

  test('returns the error body of a 422', async () => {
    const body = { code: 'NOT_REPOSTABLE', message: 'Post is not repostable' };
    fetchAnswering(jsonResponse(422, body));

    const result = await repostPost(101);

    expect(result._unsafeUnwrapErr()).toEqual(body);
  });
});

describe('setPostLiked', () => {
  test('sends PUT /posts/{id}/like to like a post', async () => {
    const fetch = fetchAnswering(new Response(null, { status: 204 }));

    const result = await setPostLiked(101, true);

    const request = fetch.mock.calls[0]![0] as Request;
    expect({ url: request.url, method: request.method }).toEqual({
      url: 'http://localhost:3000/posts/101/like',
      method: 'PUT',
    });
    expect(result.isOk()).toBe(true);
  });

  test('sends DELETE /posts/{id}/like to take a like back', async () => {
    const fetch = fetchAnswering(new Response(null, { status: 204 }));

    await setPostLiked(101, false);

    const request = fetch.mock.calls[0]![0] as Request;
    expect(request.method).toBe('DELETE');
  });

  test('returns the error body of a 404', async () => {
    const body = { code: 'POST_NOT_FOUND', message: 'Post not found' };
    fetchAnswering(jsonResponse(404, body));

    const result = await setPostLiked(101, true);

    expect(result._unsafeUnwrapErr()).toEqual(body);
  });
});
