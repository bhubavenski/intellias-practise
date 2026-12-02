import { logger } from '@library-community/service-lib';
import type Koa from 'koa';
import { err, ok } from 'neverthrow';
import request from 'supertest';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import { CONFIG } from '../../../config.ts';
import { createApp } from '../../../create-app.ts';
import { createAccessToken } from '../../auth/tokens.ts';
import type { ProfileImageSlot, SocialLinks } from '../profile.schemas.ts';
import type { ProfileService } from '../profile.service.ts';

const user = { id: 7, name: 'ivan' };
const links: SocialLinks = {
  linkedin: 'https://www.linkedin.com/in/ivan-petrov',
  x: 'https://x.com/ivan_petrov',
};
const interests = [{ id: 10, name: 'Law' }];
const followedAuthors = [
  { id: 20, name: 'Robert C. Martin', openLibraryKey: 'OL2653686A', topWork: 'Clean Code' },
];
const bio = 'I read about software design, and review the books that changed how I write code.';
const portrait = { id: '0b7e2f4e-6f6c-4a5e-9d55-3c1f2a8b9e01', width: 800, height: 800 };
const profile = {
  user,
  email: null,
  bio,
  avatar: portrait,
  cover: null,
  interests,
  followedAuthors,
  socialLinks: links,
  followerCount: 3,
  followingCount: 5,
  followedByMe: true,
  postCount: 8,
  likeCount: 140,
};
const listedUser = {
  user: { id: 8, name: 'maria' },
  bio,
  avatar: portrait,
  interests,
  followedAuthors,
  followerCount: 3,
  postCount: 8,
  likeCount: 140,
};
const accessToken = createAccessToken(user.id, CONFIG.JWT_PRIVATE_KEY);

let profileService: Mocked<ProfileService>;
let app: ReturnType<Koa['callback']>;

beforeEach(() => {
  profileService = {
    getProfileBy: vi.fn(async () => ok(profile)),
    getUsersBy: vi.fn(async () => ok({ users: [listedUser], nextOffset: null })),
    getUsersWithInterestsBy: vi.fn(),
    replaceInterests: vi.fn(async () => ok(interests)),
    replaceFollowedAuthors: vi.fn(async () => ok(followedAuthors)),
    replaceSocialLinks: vi.fn(async (_, replaced) => ok(replaced)),
    replaceBio: vi.fn(async (_, replaced) => ok(replaced)),
    replaceProfileImage: vi.fn(async () => ok(portrait)),
    followUser: vi.fn(async () => ok(undefined)),
    unfollowUser: vi.fn(async () => ok(undefined)),
    getFollowedUsersBy: vi.fn(async () => ok({ users: [], nextOffset: null })),
  };
  app = createApp({ profileService }).callback();
});

describe('GET /users', () => {
  function searchUsers(query: string) {
    return request(app).get(`/users?${query}`).set('Authorization', `Bearer ${accessToken}`);
  }

  test('returns 200 with the users found, and searches every user by default', async () => {
    const response = await searchUsers('');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ users: [listedUser], nextOffset: null });
    expect(profileService.getUsersBy).toHaveBeenCalledExactlyOnceWith(user.id, {
      search: { query: undefined, tagIds: [], authorKeys: [], match: 'exact' },
      offset: 0,
      limit: 20,
    });
  });

  test('passes the normalized query, the repeated filters with their repeats merged, and the page', async () => {
    await searchUsers(
      'query=%20%20Mar%20%20&tagId=4&tagId=9&tagId=4&authorKey=OL2653686A&match=partial&offset=40&limit=10'
    );

    expect(profileService.getUsersBy).toHaveBeenCalledExactlyOnceWith(user.id, {
      search: { query: 'mar', tagIds: [4, 9], authorKeys: ['OL2653686A'], match: 'partial' },
      offset: 40,
      limit: 10,
    });
  });

  test("answers 400 INVALID_QUERY for a book's key as an authorKey, without searching", async () => {
    const response = await searchUsers('authorKey=OL17618370W');

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      code: 'INVALID_QUERY',
      issues: [expect.objectContaining({ path: ['authorKey', 0] })],
    });
    expect(profileService.getUsersBy).not.toHaveBeenCalled();
  });

  test('answers 400 INVALID_QUERY for a match other than exact or partial', async () => {
    const response = await searchUsers('match=some');

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      code: 'INVALID_QUERY',
      issues: [expect.objectContaining({ path: ['match'] })],
    });
  });
});

describe('GET /me/following', () => {
  function listFollowing(query: string) {
    return request(app).get(`/me/following?${query}`).set('Authorization', `Bearer ${accessToken}`);
  }

  test("lists the signed-in user's follows from the first page of 20 by default", async () => {
    const response = await listFollowing('');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ users: [], nextOffset: null });
    expect(profileService.getFollowedUsersBy).toHaveBeenCalledExactlyOnceWith(user.id, {
      offset: 0,
      limit: 20,
    });
  });

  test('answers 400 INVALID_QUERY for a limit over 50, without listing', async () => {
    const response = await listFollowing('limit=51');

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      code: 'INVALID_QUERY',
      issues: [expect.objectContaining({ path: ['limit'] })],
    });
    expect(profileService.getFollowedUsersBy).not.toHaveBeenCalled();
  });
});

describe('GET /users/:id/profile', () => {
  function getProfile(id: string | number) {
    return request(app).get(`/users/${id}/profile`).set('Authorization', `Bearer ${accessToken}`);
  }

  test("returns 200 with the user's profile, as the signed-in user sees it", async () => {
    const response = await getProfile(8);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ profile });
    expect(profileService.getProfileBy).toHaveBeenCalledExactlyOnceWith(8, user.id);
  });

  test('answers 404 USER_NOT_FOUND for a user that does not exist', async () => {
    profileService.getProfileBy.mockImplementation(async () => err({ type: 'USER_NOT_FOUND' }));

    const response = await getProfile(8);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ code: 'USER_NOT_FOUND', message: 'User not found' });
  });

  test.each<{ id: string; why: string }>([
    { id: 'ivan', why: 'that is not a number' },
    { id: '1.5', why: 'that is not an integer' },
    { id: '0', why: 'that is not positive' },
    { id: '2147483648', why: 'above the largest Postgres integer' },
  ])('answers 404 USER_NOT_FOUND for an id $why, without getting the profile', async ({ id }) => {
    const response = await getProfile(id);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ code: 'USER_NOT_FOUND', message: 'User not found' });
    expect(profileService.getProfileBy).not.toHaveBeenCalled();
  });

  test('answers 401 MISSING_ACCESS_TOKEN without an Authorization header', async () => {
    const response = await request(app).get('/users/7/profile');

    expect(response.status).toBe(401);
    expect(response.body.code).toBe('MISSING_ACCESS_TOKEN');
    expect(profileService.getProfileBy).not.toHaveBeenCalled();
  });

  test('answers an unexpected error with a generic 500', async () => {
    vi.spyOn(logger, 'error').mockImplementation(() => logger);
    profileService.getProfileBy.mockImplementation(async () => {
      throw new Error('connection lost');
    });

    const response = await getProfile(7);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  });
});

describe('PUT /me/interests', () => {
  function putInterests(body: unknown) {
    return request(app)
      .put('/me/interests')
      .set('Authorization', `Bearer ${accessToken}`)
      .send(body as object);
  }

  test("replaces the signed-in user's interests with the cleaned names, and returns their tags", async () => {
    const response = await putInterests({ interests: ['  Law ', 'Domain \t Driven'] });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ interests });
    expect(profileService.replaceInterests).toHaveBeenCalledExactlyOnceWith(user.id, [
      'Law',
      'Domain Driven',
    ]);
  });

  test.each([
    { body: { interests: 'Law' }, why: 'that are not a list' },
    { body: { interests: Array.from({ length: 21 }, (_, n) => `Tag ${n}`) }, why: 'over 20' },
    { body: { interests: ['Law', 'a'.repeat(51)] }, why: 'with a name over 50 characters' },
    { body: { interests: ['Law', '  '] }, why: 'with a name that is empty once trimmed' },
  ])('answers 400 INVALID_BODY for interests $why, without replacing', async ({ body }) => {
    const response = await putInterests(body);

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('INVALID_BODY');
    expect(profileService.replaceInterests).not.toHaveBeenCalled();
  });

  test('answers 401 INVALID_ACCESS_TOKEN for a valid access token whose user no longer exists', async () => {
    profileService.replaceInterests.mockImplementation(async () => err({ type: 'USER_NOT_FOUND' }));

    const response = await putInterests({ interests: ['Law'] });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' });
  });
});

describe('PUT /me/followed-authors', () => {
  function putFollowedAuthors(body: unknown) {
    return request(app)
      .put('/me/followed-authors')
      .set('Authorization', `Bearer ${accessToken}`)
      .send(body as object);
  }

  test('replaces the authors the signed-in user follows, and returns them', async () => {
    const response = await putFollowedAuthors({ authorIds: [20] });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ followedAuthors });
    expect(profileService.replaceFollowedAuthors).toHaveBeenCalledExactlyOnceWith(user.id, [20]);
  });

  test.each([
    { body: { authorIds: 20 }, why: 'that are not a list' },
    { body: { authorIds: Array.from({ length: 51 }, (_, n) => n + 1) }, why: 'over 50' },
    { body: { authorIds: ['20'] }, why: 'with an id that is a string' },
    { body: { authorIds: [1.5] }, why: 'with an id that is not an integer' },
    { body: { authorIds: [0] }, why: 'with an id that is not positive' },
    { body: { authorIds: [2 ** 31] }, why: 'with an id above the largest Postgres integer' },
  ])('answers 400 INVALID_BODY for author ids $why, without replacing', async ({ body }) => {
    const response = await putFollowedAuthors(body);

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('INVALID_BODY');
    expect(profileService.replaceFollowedAuthors).not.toHaveBeenCalled();
  });

  test("answers 422 UNKNOWN_AUTHOR for an id that is no author's", async () => {
    profileService.replaceFollowedAuthors.mockImplementation(async () =>
      err({ type: 'UNKNOWN_AUTHOR' })
    );

    const response = await putFollowedAuthors({ authorIds: [20, 999] });

    expect(response.status).toBe(422);
    expect(response.body).toEqual({
      code: 'UNKNOWN_AUTHOR',
      message: 'One of the authors does not exist',
    });
  });

  test('answers 401 INVALID_ACCESS_TOKEN for a valid access token whose user no longer exists', async () => {
    profileService.replaceFollowedAuthors.mockImplementation(async () =>
      err({ type: 'USER_NOT_FOUND' })
    );

    const response = await putFollowedAuthors({ authorIds: [20] });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' });
  });
});

describe('PUT /me/social-links', () => {
  function putSocialLinks(body: unknown) {
    return request(app)
      .put('/me/social-links')
      .set('Authorization', `Bearer ${accessToken}`)
      .send(body as object);
  }

  test("replaces the signed-in user's links in their canonical form, and returns them", async () => {
    const response = await putSocialLinks({
      linkedin: 'http://bg.linkedin.com/in/ivan-petrov/?trk=1',
      x: 'https://twitter.com/ivan_petrov',
    });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ socialLinks: links });
    expect(profileService.replaceSocialLinks).toHaveBeenCalledExactlyOnceWith(user.id, links);
  });

  test("drops the body fields the schema doesn't define", async () => {
    await putSocialLinks({ ...links, mastodon: 'https://mastodon.social/@ivan' });

    expect(profileService.replaceSocialLinks).toHaveBeenCalledExactlyOnceWith(user.id, links);
  });

  test('answers 400 INVALID_BODY with an issue on the rejected link, without replacing', async () => {
    const response = await putSocialLinks({ linkedin: 'https://x.com/ivan_petrov', x: null });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      code: 'INVALID_BODY',
      issues: [expect.objectContaining({ path: ['linkedin'] })],
    });
    expect(profileService.replaceSocialLinks).not.toHaveBeenCalled();
  });

  test('answers 401 INVALID_ACCESS_TOKEN for a valid access token whose user no longer exists', async () => {
    profileService.replaceSocialLinks.mockImplementation(async () =>
      err({ type: 'USER_NOT_FOUND' })
    );

    const response = await putSocialLinks(links);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' });
  });

  test('answers 401 MISSING_ACCESS_TOKEN without an Authorization header, without replacing', async () => {
    const response = await request(app).put('/me/social-links').send(links);

    expect(response.status).toBe(401);
    expect(response.body.code).toBe('MISSING_ACCESS_TOKEN');
    expect(profileService.replaceSocialLinks).not.toHaveBeenCalled();
  });
});

describe('PUT /me/bio', () => {
  function putBio(body: unknown) {
    return request(app)
      .put('/me/bio')
      .set('Authorization', `Bearer ${accessToken}`)
      .send(body as object);
  }

  test("replaces the signed-in user's bio with the trimmed text, and returns it", async () => {
    const response = await putBio({ bio: `  ${bio}\n` });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ bio });
    expect(profileService.replaceBio).toHaveBeenCalledExactlyOnceWith(user.id, bio);
  });

  test('takes an empty bio, which removes it', async () => {
    const response = await putBio({ bio: '' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ bio: '' });
  });

  test('answers 400 INVALID_BODY for a bio of 401 characters, without replacing', async () => {
    const response = await putBio({ bio: 'a'.repeat(401) });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      code: 'INVALID_BODY',
      issues: [expect.objectContaining({ path: ['bio'], message: 'Write up to 400 characters.' })],
    });
    expect(profileService.replaceBio).not.toHaveBeenCalled();
  });

  test('answers 400 INVALID_BODY for a body without a bio, without replacing', async () => {
    const response = await putBio({});

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      code: 'INVALID_BODY',
      issues: [expect.objectContaining({ path: ['bio'] })],
    });
    expect(profileService.replaceBio).not.toHaveBeenCalled();
  });

  test('answers 401 INVALID_ACCESS_TOKEN for a valid access token whose user no longer exists', async () => {
    profileService.replaceBio.mockImplementation(async () => err({ type: 'USER_NOT_FOUND' }));

    const response = await putBio({ bio });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' });
  });

  test('answers 401 MISSING_ACCESS_TOKEN without an Authorization header, without replacing', async () => {
    const response = await request(app).put('/me/bio').send({ bio });

    expect(response.status).toBe(401);
    expect(response.body.code).toBe('MISSING_ACCESS_TOKEN');
    expect(profileService.replaceBio).not.toHaveBeenCalled();
  });
});

describe.each<ProfileImageSlot>(['avatar', 'cover'])('PUT /me/%s', (slot) => {
  function putProfileImage(body: unknown) {
    return request(app)
      .put(`/me/${slot}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send(body as object);
  }

  test(`replaces the signed-in user's ${slot} with one of their images, and returns it`, async () => {
    const response = await putProfileImage({ imageId: portrait.id });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ [slot]: portrait });
    expect(profileService.replaceProfileImage).toHaveBeenCalledExactlyOnceWith(
      user.id,
      slot,
      portrait.id
    );
  });

  test(`removes the ${slot} for a null imageId, and returns null`, async () => {
    profileService.replaceProfileImage.mockImplementation(async () => ok(null));

    const response = await putProfileImage({ imageId: null });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ [slot]: null });
    expect(profileService.replaceProfileImage).toHaveBeenCalledExactlyOnceWith(user.id, slot, null);
  });

  test.each([
    { body: {}, why: 'without an imageId' },
    { body: { imageId: 'portrait.webp' }, why: 'with an imageId that is not a UUID' },
  ])('answers 400 INVALID_BODY $why, without replacing', async ({ body }) => {
    const response = await putProfileImage(body);

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('INVALID_BODY');
    expect(profileService.replaceProfileImage).not.toHaveBeenCalled();
  });

  test("answers 422 UNKNOWN_IMAGE for an image that isn't the signed-in user's", async () => {
    profileService.replaceProfileImage.mockImplementation(async () =>
      err({ type: 'UNKNOWN_IMAGE' })
    );

    const response = await putProfileImage({ imageId: portrait.id });

    expect(response.status).toBe(422);
    expect(response.body).toEqual({
      code: 'UNKNOWN_IMAGE',
      message: 'The image is not one of your images',
    });
  });

  test("answers 503 IMAGE_SERVICE_UNAVAILABLE when media-service can't check the image", async () => {
    profileService.replaceProfileImage.mockImplementation(async () =>
      err({ type: 'IMAGE_SERVICE_UNAVAILABLE' })
    );

    const response = await putProfileImage({ imageId: portrait.id });

    expect(response.status).toBe(503);
    expect(response.body.code).toBe('IMAGE_SERVICE_UNAVAILABLE');
  });

  test('answers 401 INVALID_ACCESS_TOKEN for a valid access token whose user no longer exists', async () => {
    profileService.replaceProfileImage.mockImplementation(async () =>
      err({ type: 'USER_NOT_FOUND' })
    );

    const response = await putProfileImage({ imageId: portrait.id });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' });
  });

  test('answers 401 MISSING_ACCESS_TOKEN without an Authorization header, without replacing', async () => {
    const response = await request(app).put(`/me/${slot}`).send({ imageId: portrait.id });

    expect(response.status).toBe(401);
    expect(response.body.code).toBe('MISSING_ACCESS_TOKEN');
    expect(profileService.replaceProfileImage).not.toHaveBeenCalled();
  });
});

describe.each<{ method: 'put' | 'delete'; serviceMethod: 'followUser' | 'unfollowUser' }>([
  { method: 'put', serviceMethod: 'followUser' },
  { method: 'delete', serviceMethod: 'unfollowUser' },
])('$method /users/:id/follow', ({ method, serviceMethod }) => {
  function changeFollow(id: string | number) {
    return request(app)[method](`/users/${id}/follow`).set('Authorization', `Bearer ${accessToken}`);
  }

  test('answers 204 for the signed-in user and the user in the path', async () => {
    const response = await changeFollow(8);

    expect(response.status).toBe(204);
    expect(profileService[serviceMethod]).toHaveBeenCalledExactlyOnceWith(user.id, 8);
  });

  test('answers 404 USER_NOT_FOUND for a user that does not exist', async () => {
    profileService[serviceMethod].mockImplementation(async () => err({ type: 'UNKNOWN_USER' }));

    const response = await changeFollow(8);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ code: 'USER_NOT_FOUND', message: 'User not found' });
  });

  test('answers 404 USER_NOT_FOUND for an id that is not a positive integer, without calling the service', async () => {
    const response = await changeFollow('ivan');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ code: 'USER_NOT_FOUND', message: 'User not found' });
    expect(profileService[serviceMethod]).not.toHaveBeenCalled();
  });

  test('answers 401 MISSING_ACCESS_TOKEN without an Authorization header', async () => {
    const response = await request(app)[method]('/users/8/follow');

    expect(response.status).toBe(401);
    expect(response.body.code).toBe('MISSING_ACCESS_TOKEN');
    expect(profileService[serviceMethod]).not.toHaveBeenCalled();
  });
});

describe('PUT /users/:id/follow', () => {
  test("answers 422 CANNOT_FOLLOW_YOURSELF for the signed-in user's own id", async () => {
    profileService.followUser.mockImplementation(async () =>
      err({ type: 'CANNOT_FOLLOW_YOURSELF' })
    );

    const response = await request(app)
      .put(`/users/${user.id}/follow`)
      .set('Authorization', `Bearer ${accessToken}`);

    expect(response.status).toBe(422);
    expect(response.body).toEqual({
      code: 'CANNOT_FOLLOW_YOURSELF',
      message: 'You cannot follow yourself',
    });
  });

  test('answers 401 INVALID_ACCESS_TOKEN for a valid access token whose user no longer exists', async () => {
    profileService.followUser.mockImplementation(async () => err({ type: 'USER_NOT_FOUND' }));

    const response = await request(app)
      .put('/users/8/follow')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' });
  });
});
