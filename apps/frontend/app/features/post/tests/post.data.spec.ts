import { afterEach, describe, expect, test, vi } from 'vitest';
import { setAccessToken } from '~/api/client';
import { fetchAnswering, fetchNeverAnswering, jsonResponse } from '~/tests/fake-fetch';
import { fetchPost, publishPost, repostPost, saveEditedPost, setPostLiked } from '../post.data';
import { makePost } from './make-post';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  setAccessToken(undefined);
});

/** Makes every `AbortSignal.timeout` run out at once, as if its time had passed. */
function makeTimeoutsRunOutAtOnce() {
  return vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort());
}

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
      url: 'http://localhost:3000/api/posts/101',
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

describe('publishPost', () => {
  const idempotencyKey = '8e03978e-40d5-43e8-bc93-6894a57f9324';

  test('sends POST /posts with the post and its Idempotency-Key', async () => {
    const fetch = fetchAnswering(jsonResponse(201, { post: makePost(101, 'Finished Clean Code') }));

    await publishPost({ title: 'Finished Clean Code' }, idempotencyKey);

    const request = fetch.mock.calls[0]![0] as Request;
    expect({
      url: request.url,
      method: request.method,
      idempotencyKey: request.headers.get('Idempotency-Key'),
      body: await request.text(),
    }).toEqual({
      url: 'http://localhost:3000/api/posts',
      method: 'POST',
      idempotencyKey,
      body: JSON.stringify({ title: 'Finished Clean Code' }),
    });
  });

  test('returns the post of a 201 without Idempotent-Replayed as published by this request', async () => {
    const post = makePost(101, 'Finished Clean Code');
    fetchAnswering(jsonResponse(201, { post }));

    const result = await publishPost({ title: 'Finished Clean Code' }, idempotencyKey);

    expect(result._unsafeUnwrap()).toEqual({ post, isReplayed: false });
  });

  test('returns the post of a 201 with Idempotent-Replayed: true as published by an earlier request', async () => {
    const post = makePost(101, 'Finished Clean Code');
    const response = jsonResponse(201, { post });
    response.headers.set('Idempotent-Replayed', 'true');
    fetchAnswering(response);

    const result = await publishPost({ title: 'Changed meanwhile' }, idempotencyKey);

    expect(result._unsafeUnwrap()).toEqual({ post, isReplayed: true });
  });

  test('returns NETWORK_ERROR when POST /posts gets no answer in 30 seconds', async () => {
    fetchNeverAnswering();
    const timeout = makeTimeoutsRunOutAtOnce();

    const result = await publishPost({ title: 'Finished Clean Code' }, idempotencyKey);

    expect(timeout).toHaveBeenCalledExactlyOnceWith(30_000);
    expect(result._unsafeUnwrapErr()).toEqual({ type: 'NETWORK_ERROR' });
  });
});

describe('saveEditedPost', () => {
  test('returns NETWORK_ERROR when PATCH /posts/{id} gets no answer in 30 seconds', async () => {
    fetchNeverAnswering();
    const timeout = makeTimeoutsRunOutAtOnce();

    const result = await saveEditedPost(101, { title: 'Halfway through Clean Code' });

    expect(timeout).toHaveBeenCalledExactlyOnceWith(30_000);
    expect(result._unsafeUnwrapErr()).toEqual({ type: 'NETWORK_ERROR' });
  });
});

describe('repostPost', () => {
  const idempotencyKey = '8e03978e-40d5-43e8-bc93-6894a57f9324';

  test('sends POST /posts with the post id as repostOfId, and the Idempotency-Key', async () => {
    const fetch = fetchAnswering(jsonResponse(201, { post: makePost(102, 'Finished Clean Code') }));

    await repostPost(101, idempotencyKey);

    const request = fetch.mock.calls[0]![0] as Request;
    expect({
      url: request.url,
      method: request.method,
      idempotencyKey: request.headers.get('Idempotency-Key'),
      body: await request.text(),
    }).toEqual({
      url: 'http://localhost:3000/api/posts',
      method: 'POST',
      idempotencyKey,
      body: JSON.stringify({ repostOfId: 101 }),
    });
  });

  test('returns the error body of a 422', async () => {
    const body = { code: 'NOT_REPOSTABLE', message: 'Post is not repostable' };
    fetchAnswering(jsonResponse(422, body));

    const result = await repostPost(101, idempotencyKey);

    expect(result._unsafeUnwrapErr()).toEqual(body);
  });
});

describe('setPostLiked', () => {
  test('sends PUT /posts/{id}/like to like a post', async () => {
    const fetch = fetchAnswering(new Response(null, { status: 204 }));

    const result = await setPostLiked(101, true);

    const request = fetch.mock.calls[0]![0] as Request;
    expect({ url: request.url, method: request.method }).toEqual({
      url: 'http://localhost:3000/api/posts/101/like',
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
