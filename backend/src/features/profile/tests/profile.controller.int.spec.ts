import request from 'supertest';
import { beforeEach, describe, expect, test } from 'vitest';
import { createApp } from '../../../create-app.ts';
import { db } from '../../../db/db.ts';
import type { User } from '../../user/index.ts';

const app = createApp().callback();

type SignedUp = { user: User; accessToken: string };

async function signUp(name: string): Promise<SignedUp> {
  const response = await request(app).post('/register').send({ name, password: 'secret-1' });
  return response.body;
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
    expect(profile.body).toEqual({ profile: { user: ivan.user, socialLinks } });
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

describe('GET /users/:id/profile', () => {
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
