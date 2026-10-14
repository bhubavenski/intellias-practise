import type Koa from 'koa';
import { err, ok } from 'neverthrow';
import request from 'supertest';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import { CONFIG } from '../../../config.ts';
import { createApp } from '../../../create-app.ts';
import { logger } from '../../../lib/logger.ts';
import { createAccessToken } from '../../auth/tokens.ts';
import type { SocialLinks } from '../profile.schemas.ts';
import type { ProfileService } from '../profile.service.ts';

const user = { id: 7, name: 'ivan' };
const links: SocialLinks = {
  linkedin: 'https://www.linkedin.com/in/ivan-petrov',
  x: 'https://x.com/ivan_petrov',
};
const accessToken = createAccessToken(user.id, CONFIG.JWT_SECRET);

let profileService: Mocked<ProfileService>;
let app: ReturnType<Koa['callback']>;

beforeEach(() => {
  profileService = {
    getProfile: vi.fn(async () => ok({ user, socialLinks: links })),
    replaceSocialLinks: vi.fn(async (_, replaced) => ok(replaced)),
  };
  app = createApp({ profileService }).callback();
});

describe('GET /users/:id/profile', () => {
  function getProfile(id: string | number) {
    return request(app).get(`/users/${id}/profile`).set('Authorization', `Bearer ${accessToken}`);
  }

  test("returns 200 with the user's profile", async () => {
    const response = await getProfile(7);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ profile: { user, socialLinks: links } });
    expect(profileService.getProfile).toHaveBeenCalledExactlyOnceWith(7);
  });

  test('answers 404 USER_NOT_FOUND for a user that does not exist', async () => {
    profileService.getProfile.mockImplementation(async () => err({ type: 'USER_NOT_FOUND' }));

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
    expect(profileService.getProfile).not.toHaveBeenCalled();
  });

  test('answers 401 MISSING_ACCESS_TOKEN without an Authorization header', async () => {
    const response = await request(app).get('/users/7/profile');

    expect(response.status).toBe(401);
    expect(response.body.code).toBe('MISSING_ACCESS_TOKEN');
    expect(profileService.getProfile).not.toHaveBeenCalled();
  });

  test('answers an unexpected error with a generic 500', async () => {
    vi.spyOn(logger, 'error').mockImplementation(() => logger);
    profileService.getProfile.mockImplementation(async () => {
      throw new Error('connection lost');
    });

    const response = await getProfile(7);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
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
