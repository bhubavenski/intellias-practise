import { afterEach, describe, expect, test, vi } from 'vitest';
import { setAccessToken } from '~/api/client';
import { fetchAnswering, jsonResponse } from '~/tests/fake-fetch';
import type { SocialLinks } from '~/api/generated';
import {
  deleteUserAccount,
  fetchFollowing,
  fetchProfile,
  saveBio,
  saveInterests,
  saveProfileImage,
  saveSocialLinks,
  type ProfileImageSlot,
} from '../profile.data';

afterEach(() => {
  vi.unstubAllGlobals();
  setAccessToken(undefined);
});

describe('deleteUserAccount', () => {
  test('sends DELETE /me with the password as JSON and the access token as a bearer token', async () => {
    setAccessToken('access-token');
    const fetch = fetchAnswering(new Response(null, { status: 204 }));

    await deleteUserAccount('secret-1');

    const request = fetch.mock.calls[0]![0] as Request;
    expect({
      url: request.url,
      method: request.method,
      credentials: request.credentials,
      authorization: request.headers.get('Authorization'),
      contentType: request.headers.get('Content-Type'),
      body: await request.text(),
    }).toEqual({
      url: 'http://localhost:3000/api/me',
      method: 'DELETE',
      credentials: 'same-origin',
      authorization: 'Bearer access-token',
      contentType: 'application/json',
      body: JSON.stringify({ password: 'secret-1' }),
    });
  });

  test('returns ok for 204', async () => {
    fetchAnswering(new Response(null, { status: 204 }));

    const result = await deleteUserAccount('secret-1');

    expect(result.isOk()).toBe(true);
  });

  test.each([
    [403, { code: 'WRONG_PASSWORD', message: 'Password is incorrect' }],
    [401, { code: 'ACCESS_TOKEN_EXPIRED', message: 'Access token expired' }],
    [
      400,
      {
        code: 'INVALID_BODY',
        message: 'Invalid body',
        issues: [{ code: 'too_small', path: ['password'], message: 'Too small' }],
      },
    ],
  ])('returns the error body of a %i: %j', async (status, body) => {
    fetchAnswering(jsonResponse(status, body));

    const result = await deleteUserAccount('secret-1');

    expect(result._unsafeUnwrapErr()).toEqual(body);
  });

  test('returns NETWORK_ERROR when fetch rejects', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    const result = await deleteUserAccount('secret-1');

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'NETWORK_ERROR' });
  });
});

describe('fetchProfile', () => {
  const profile = {
    user: { id: 7, name: 'ivan' },
    interests: [{ id: 1, name: 'Domain-Driven Design' }],
    socialLinks: { linkedin: null, x: 'https://x.com/ivan_petrov' },
  };

  test("gets the user's profile with the access token as a bearer token", async () => {
    setAccessToken('access-token');
    const fetch = fetchAnswering(jsonResponse(200, { profile }));

    await fetchProfile(7);

    const request = fetch.mock.calls[0]![0] as Request;
    expect({
      url: request.url,
      method: request.method,
      authorization: request.headers.get('Authorization'),
    }).toEqual({
      url: 'http://localhost:3000/api/users/7/profile',
      method: 'GET',
      authorization: 'Bearer access-token',
    });
  });

  test('returns the profile for 200', async () => {
    fetchAnswering(jsonResponse(200, { profile }));

    const result = await fetchProfile(7);

    expect(result._unsafeUnwrap()).toEqual(profile);
  });

  test('returns the error body of a 404', async () => {
    const notFound = { code: 'USER_NOT_FOUND', message: 'User not found' };
    fetchAnswering(jsonResponse(404, notFound));

    const result = await fetchProfile(8);

    expect(result._unsafeUnwrapErr()).toEqual(notFound);
  });
});

describe('fetchFollowing', () => {
  test('gets GET /me/following from the offset, and returns the page', async () => {
    setAccessToken('access-token');
    const page = { users: [{ user: { id: 8, name: 'maria' }, avatar: null }], nextOffset: 21 };
    const fetch = fetchAnswering(jsonResponse(200, page));

    const result = await fetchFollowing(20);

    const request = fetch.mock.calls[0]![0] as Request;
    expect({ url: request.url, authorization: request.headers.get('Authorization') }).toEqual({
      url: 'http://localhost:3000/api/me/following?offset=20',
      authorization: 'Bearer access-token',
    });
    expect(result._unsafeUnwrap()).toEqual(page);
  });
});

describe('saveBio', () => {
  test('sends PUT /me/bio with the bio as JSON, and returns it as the API stored it', async () => {
    setAccessToken('access-token');
    const fetch = fetchAnswering(jsonResponse(200, { bio: 'I read about law.' }));

    const result = await saveBio('  I read about law.  ');

    const request = fetch.mock.calls[0]![0] as Request;
    expect({
      url: request.url,
      method: request.method,
      authorization: request.headers.get('Authorization'),
      body: await request.text(),
    }).toEqual({
      url: 'http://localhost:3000/api/me/bio',
      method: 'PUT',
      authorization: 'Bearer access-token',
      body: JSON.stringify({ bio: '  I read about law.  ' }),
    });
    expect(result._unsafeUnwrap()).toBe('I read about law.');
  });
});

describe('saveInterests', () => {
  test('sends PUT /me/interests with the names as JSON and the access token', async () => {
    setAccessToken('access-token');
    const fetch = fetchAnswering(jsonResponse(200, { interests: [] }));

    await saveInterests(['Law', 'Ethics']);

    const request = fetch.mock.calls[0]![0] as Request;
    expect({
      url: request.url,
      method: request.method,
      authorization: request.headers.get('Authorization'),
      contentType: request.headers.get('Content-Type'),
      body: await request.text(),
    }).toEqual({
      url: 'http://localhost:3000/api/me/interests',
      method: 'PUT',
      authorization: 'Bearer access-token',
      contentType: 'application/json',
      body: JSON.stringify({ interests: ['Law', 'Ethics'] }),
    });
  });

  test('returns the tags as the API stored them, for 200', async () => {
    const stored = [{ id: 1, name: 'Law' }];
    fetchAnswering(jsonResponse(200, { interests: stored }));

    const result = await saveInterests(['law']);

    expect(result._unsafeUnwrap()).toEqual(stored);
  });

  test('returns the error body of a 400', async () => {
    const invalidBody = {
      code: 'INVALID_BODY',
      message: 'Invalid body',
      issues: [{ code: 'too_big', path: ['interests'], message: 'Choose up to 20 interests.' }],
    };
    fetchAnswering(jsonResponse(400, invalidBody));

    const result = await saveInterests(['Law']);

    expect(result._unsafeUnwrapErr()).toEqual(invalidBody);
  });
});

describe('saveSocialLinks', () => {
  const links: SocialLinks = {
    linkedin: 'https://www.linkedin.com/in/ivan-petrov',
    x: null,
  };

  test('sends PUT /me/social-links with the links as JSON and the access token', async () => {
    setAccessToken('access-token');
    const fetch = fetchAnswering(jsonResponse(200, { socialLinks: links }));

    await saveSocialLinks(links);

    const request = fetch.mock.calls[0]![0] as Request;
    expect({
      url: request.url,
      method: request.method,
      authorization: request.headers.get('Authorization'),
      contentType: request.headers.get('Content-Type'),
      body: await request.text(),
    }).toEqual({
      url: 'http://localhost:3000/api/me/social-links',
      method: 'PUT',
      authorization: 'Bearer access-token',
      contentType: 'application/json',
      body: JSON.stringify(links),
    });
  });

  test('returns the links as the API stored them, for 200', async () => {
    const stored = { ...links, linkedin: 'https://www.linkedin.com/in/ivan' };
    fetchAnswering(jsonResponse(200, { socialLinks: stored }));

    const result = await saveSocialLinks(links);

    expect(result._unsafeUnwrap()).toEqual(stored);
  });

  test('returns the error body of a 400', async () => {
    const invalidBody = {
      code: 'INVALID_BODY',
      message: 'Invalid body',
      issues: [
        { code: 'custom', path: ['linkedin'], message: 'Enter the URL of a LinkedIn profile' },
      ],
    };
    fetchAnswering(jsonResponse(400, invalidBody));

    const result = await saveSocialLinks(links);

    expect(result._unsafeUnwrapErr()).toEqual(invalidBody);
  });
});

describe('saveProfileImage', () => {
  const portrait = { id: '0b7e2f4e-6f6c-4a5e-9d55-3c1f2a8b9e01', width: 800, height: 800 };

  test.each<ProfileImageSlot>(['avatar', 'cover'])(
    'sends PUT /me/%s with the image id as JSON and the access token',
    async (slot) => {
      setAccessToken('access-token');
      const fetch = fetchAnswering(jsonResponse(200, { [slot]: portrait }));

      await saveProfileImage(slot, portrait.id);

      const request = fetch.mock.calls[0]![0] as Request;
      expect({
        url: request.url,
        method: request.method,
        authorization: request.headers.get('Authorization'),
        body: await request.text(),
      }).toEqual({
        url: `http://localhost:3000/api/me/${slot}`,
        method: 'PUT',
        authorization: 'Bearer access-token',
        body: JSON.stringify({ imageId: portrait.id }),
      });
    }
  );

  test.each<ProfileImageSlot>(['avatar', 'cover'])('returns the %s as stored, for 200', async (slot) => {
    fetchAnswering(jsonResponse(200, { [slot]: portrait }));

    const result = await saveProfileImage(slot, portrait.id);

    expect(result._unsafeUnwrap()).toEqual(portrait);
  });

  test('returns the error body of a 422', async () => {
    const unknownImage = { code: 'UNKNOWN_IMAGE', message: 'The image is not one of your images' };
    fetchAnswering(jsonResponse(422, unknownImage));

    const result = await saveProfileImage('avatar', portrait.id);

    expect(result._unsafeUnwrapErr()).toEqual(unknownImage);
  });
});
