import request from 'supertest';
import { beforeEach, describe, expect, test } from 'vitest';
import { insertAuthors } from '../../../../test/authors.ts';
import { makeRegistration } from '../../../../test/users.ts';
import { createApp } from '../../../create-app.ts';
import { db } from '../../../db/db.ts';
import type { User } from '../../user/index.ts';

const app = createApp().callback();

type SignedUp = { user: User; email: string; accessToken: string };

async function signUp(name: string): Promise<SignedUp> {
  const registration = makeRegistration(name);
  const response = await request(app).post('/register').send(registration);
  return { ...response.body, email: registration.email };
}

function getProfileAs(viewer: SignedUp, userId: number) {
  return request(app)
    .get(`/users/${userId}/profile`)
    .set('Authorization', `Bearer ${viewer.accessToken}`);
}

let ivan: SignedUp;

beforeEach(async () => {
  ivan = await signUp('ivan');
});

describe('PUT /me/social-links, then GET /users/:id/profile', () => {
  test('stores the links in their canonical form, and the profile shows them', async () => {
    const put = await request(app)
      .put('/me/social-links')
      .set('Authorization', `Bearer ${ivan.accessToken}`)
      .send({ linkedin: 'https://bg.linkedin.com/in/ivan-petrov/', x: null });

    const profile = await request(app)
      .get(`/users/${ivan.user.id}/profile`)
      .set('Authorization', `Bearer ${ivan.accessToken}`);

    const socialLinks = { linkedin: 'https://www.linkedin.com/in/ivan-petrov', x: null };
    expect(put.status).toBe(200);
    expect(put.body).toEqual({ socialLinks });
    expect(profile.status).toBe(200);
    expect(profile.body).toEqual({
      profile: {
        user: ivan.user,
        email: ivan.email,
        interests: [],
        followedAuthors: [],
        socialLinks,
      },
    });
  });

  test("shows a user's profile to another signed-in user", async () => {
    await request(app)
      .put('/me/social-links')
      .set('Authorization', `Bearer ${ivan.accessToken}`)
      .send({ linkedin: null, x: 'https://x.com/ivan_petrov' });
    const maria = await signUp('maria');

    const profile = await request(app)
      .get(`/users/${ivan.user.id}/profile`)
      .set('Authorization', `Bearer ${maria.accessToken}`);

    expect(profile.status).toBe(200);
    expect(profile.body.profile.socialLinks).toEqual({
      linkedin: null,
      x: 'https://x.com/ivan_petrov',
    });
  });
});

describe('PUT /me/interests, then GET /users/:id/profile', () => {
  test('stores the interests in their order, merging names of one tag, and the profile shows them', async () => {
    const put = await request(app)
      .put('/me/interests')
      .set('Authorization', `Bearer ${ivan.accessToken}`)
      .send({ interests: ['Software Architecture', 'Law', ' software  ARCHITECTURE'] });

    const profile = await request(app)
      .get(`/users/${ivan.user.id}/profile`)
      .set('Authorization', `Bearer ${ivan.accessToken}`);

    const interests = [
      { id: expect.any(Number), name: 'Software Architecture' },
      { id: expect.any(Number), name: 'Law' },
    ];
    expect(put.status).toBe(200);
    expect(put.body).toEqual({ interests });
    expect(profile.body.profile.interests).toEqual(interests);
  });

  test("gives another user the tag that's already there, in its first spelling", async () => {
    await request(app)
      .put('/me/interests')
      .set('Authorization', `Bearer ${ivan.accessToken}`)
      .send({ interests: ['Domain-Driven Design'] });
    const maria = await signUp('maria');

    const put = await request(app)
      .put('/me/interests')
      .set('Authorization', `Bearer ${maria.accessToken}`)
      .send({ interests: ['domain-driven design'] });

    const ivansTag = (
      await request(app)
        .get(`/users/${ivan.user.id}/profile`)
        .set('Authorization', `Bearer ${ivan.accessToken}`)
    ).body.profile.interests[0];
    expect(put.body).toEqual({ interests: [ivansTag] });
    expect(ivansTag.name).toBe('Domain-Driven Design');
  });
});

describe('PUT /me/followed-authors, then GET /users/:id/profile', () => {
  function putFollowedAuthors(authorIds: number[]) {
    return request(app)
      .put('/me/followed-authors')
      .set('Authorization', `Bearer ${ivan.accessToken}`)
      .send({ authorIds });
  }

  test('stores the authors in their order, merging repeated ids, and the profile shows them', async () => {
    const [martin, beck] = await insertAuthors(['Robert C. Martin', 'Kent Beck']);

    const put = await putFollowedAuthors([beck!.id, martin!.id, beck!.id]);
    const profile = await getProfileAs(ivan, ivan.user.id);

    expect(put.status).toBe(200);
    expect(put.body).toEqual({ followedAuthors: [beck, martin] });
    expect(profile.body.profile.followedAuthors).toEqual([beck, martin]);
  });

  test("answers 422 UNKNOWN_AUTHOR for an id that is no author's, and keeps the authors followed", async () => {
    const [martin] = await insertAuthors(['Robert C. Martin']);
    await putFollowedAuthors([martin!.id]);

    const put = await putFollowedAuthors([martin!.id + 100]);
    const profile = await getProfileAs(ivan, ivan.user.id);

    expect(put.status).toBe(422);
    expect(put.body.code).toBe('UNKNOWN_AUTHOR');
    expect(profile.body.profile.followedAuthors).toEqual([martin]);
  });
});

describe('GET /users/:id/profile', () => {
  test('shows the user their own email while it is private', async () => {
    const profile = await getProfileAs(ivan, ivan.user.id);

    expect(profile.body.profile.email).toBe(ivan.email);
  });

  test('shows another user null for a private email', async () => {
    const maria = await signUp('maria');

    const profile = await getProfileAs(maria, ivan.user.id);

    expect(profile.body.profile.email).toBeNull();
  });

  test('shows another user the email once PUT /me/email makes it public', async () => {
    await request(app)
      .put('/me/email')
      .set('Authorization', `Bearer ${ivan.accessToken}`)
      .send({ email: ivan.email, isPublic: true });
    const maria = await signUp('maria');

    const profile = await getProfileAs(maria, ivan.user.id);

    expect(profile.body.profile.email).toBe(ivan.email);
  });

  test('answers 404 USER_NOT_FOUND for an id nobody has', async () => {
    const response = await request(app)
      .get(`/users/${ivan.user.id + 1}/profile`)
      .set('Authorization', `Bearer ${ivan.accessToken}`);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ code: 'USER_NOT_FOUND', message: 'User not found' });
  });

  test('answers 401 MISSING_ACCESS_TOKEN to a visitor who is not signed in', async () => {
    const response = await request(app).get(`/users/${ivan.user.id}/profile`);

    expect(response.status).toBe(401);
    expect(response.body.code).toBe('MISSING_ACCESS_TOKEN');
  });
});

describe('PUT /me/social-links', () => {
  test("answers 401 INVALID_ACCESS_TOKEN to a deleted user's access token", async () => {
    await db.deleteFrom('user').where('id', '=', ivan.user.id).execute();

    const response = await request(app)
      .put('/me/social-links')
      .set('Authorization', `Bearer ${ivan.accessToken}`)
      .send({ linkedin: null, x: null });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' });
  });
});
