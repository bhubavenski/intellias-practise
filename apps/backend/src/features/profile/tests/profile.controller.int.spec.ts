import request from 'supertest';
import { beforeEach, describe, expect, test } from 'vitest';
import { createAppWithFakes } from '../../../../test/app-with-fakes.ts';
import { insertAuthors } from '../../../../test/authors.ts';
import { makeImageFile } from '../../../../test/images.ts';
import { makeRegistration } from '../../../../test/users.ts';
import { db } from '../../../db/db.ts';
import type { Image } from '../../image/index.ts';
import type { User } from '../../user/index.ts';

const app = createAppWithFakes();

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

async function uploadImageAs(uploader: SignedUp, width: number, height: number): Promise<Image> {
  const response = await request(app)
    .post('/images')
    .set('Authorization', `Bearer ${uploader.accessToken}`)
    .attach('image', await makeImageFile(width, height), 'photo.jpg');
  return response.body.image;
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
        bio: '',
        avatar: null,
        cover: null,
        interests: [],
        followedAuthors: [],
        socialLinks,
        followerCount: 0,
        followingCount: 0,
        followedByMe: false,
        postCount: 0,
        likeCount: 0,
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

describe('PUT /me/bio, then GET /users/:id/profile', () => {
  function putBioAs(writer: SignedUp, bio: string) {
    return request(app)
      .put('/me/bio')
      .set('Authorization', `Bearer ${writer.accessToken}`)
      .send({ bio });
  }

  test('stores the trimmed bio, and the profile shows it to another user', async () => {
    const put = await putBioAs(ivan, '  I review books on software design.  ');
    const maria = await signUp('maria');

    const profile = await getProfileAs(maria, ivan.user.id);

    expect(put.status).toBe(200);
    expect(put.body).toEqual({ bio: 'I review books on software design.' });
    expect(profile.body.profile.bio).toBe('I review books on software design.');
  });

  test('stores a bio of 400 characters', async () => {
    const bio = 'a'.repeat(400);

    const put = await putBioAs(ivan, bio);
    const profile = await getProfileAs(ivan, ivan.user.id);

    expect(put.status).toBe(200);
    expect(profile.body.profile.bio).toBe(bio);
  });

  test('removes the bio for an empty one', async () => {
    await putBioAs(ivan, 'I review books on software design.');

    await putBioAs(ivan, '');
    const profile = await getProfileAs(ivan, ivan.user.id);

    expect(profile.body.profile.bio).toBe('');
  });

  test('answers 400 INVALID_BODY for a bio of 401 characters, and keeps the old one', async () => {
    await putBioAs(ivan, 'I review books on software design.');

    const put = await putBioAs(ivan, 'a'.repeat(401));
    const profile = await getProfileAs(ivan, ivan.user.id);

    expect(put.status).toBe(400);
    expect(put.body.code).toBe('INVALID_BODY');
    expect(profile.body.profile.bio).toBe('I review books on software design.');
  });

  test("answers 401 INVALID_ACCESS_TOKEN to a deleted user's access token", async () => {
    await db.deleteFrom('user').where('id', '=', ivan.user.id).execute();

    const response = await putBioAs(ivan, 'I review books on software design.');

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' });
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

describe('PUT /me/avatar and PUT /me/cover, then GET /users/:id/profile', () => {
  function putProfileImageAs(owner: SignedUp, slot: 'avatar' | 'cover', imageId: string | null) {
    return request(app)
      .put(`/me/${slot}`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ imageId });
  }

  test('stores an uploaded avatar and cover, and the profile shows them to another user', async () => {
    const portrait = await uploadImageAs(ivan, 800, 800);
    const shelfPhoto = await uploadImageAs(ivan, 1800, 600);
    const maria = await signUp('maria');

    const avatarPut = await putProfileImageAs(ivan, 'avatar', portrait.id);
    const coverPut = await putProfileImageAs(ivan, 'cover', shelfPhoto.id);
    const profile = await getProfileAs(maria, ivan.user.id);

    expect(avatarPut.status).toBe(200);
    expect(avatarPut.body).toEqual({ avatar: portrait });
    expect(coverPut.body).toEqual({ cover: shelfPhoto });
    expect(profile.body.profile).toMatchObject({ avatar: portrait, cover: shelfPhoto });
  });

  test('deletes the replaced avatar, so that GET /images/:id no longer serves it', async () => {
    const oldPortrait = await uploadImageAs(ivan, 800, 800);
    const newPortrait = await uploadImageAs(ivan, 600, 600);
    await putProfileImageAs(ivan, 'avatar', oldPortrait.id);

    await putProfileImageAs(ivan, 'avatar', newPortrait.id);

    expect((await request(app).get(`/images/${oldPortrait.id}`)).status).toBe(404);
    expect((await request(app).get(`/images/${newPortrait.id}`)).status).toBe(200);
  });

  test("keeps a replaced avatar that is also the user's cover", async () => {
    const portrait = await uploadImageAs(ivan, 800, 800);
    await putProfileImageAs(ivan, 'avatar', portrait.id);
    await putProfileImageAs(ivan, 'cover', portrait.id);

    await putProfileImageAs(ivan, 'avatar', null);

    const profile = await getProfileAs(ivan, ivan.user.id);
    expect(profile.body.profile).toMatchObject({ avatar: null, cover: portrait });
    expect((await request(app).get(`/images/${portrait.id}`)).status).toBe(200);
  });

  test("answers 422 UNKNOWN_IMAGE for another user's image, and keeps the avatar", async () => {
    const portrait = await uploadImageAs(ivan, 800, 800);
    await putProfileImageAs(ivan, 'avatar', portrait.id);
    const maria = await signUp('maria');
    const mariasPhoto = await uploadImageAs(maria, 800, 800);

    const put = await putProfileImageAs(ivan, 'avatar', mariasPhoto.id);

    const profile = await getProfileAs(ivan, ivan.user.id);
    expect(put.status).toBe(422);
    expect(put.body.code).toBe('UNKNOWN_IMAGE');
    expect(profile.body.profile.avatar).toEqual(portrait);
  });

  test('DELETE /me deletes a user who has an avatar and a cover', async () => {
    const portrait = await uploadImageAs(ivan, 800, 800);
    const shelfPhoto = await uploadImageAs(ivan, 1800, 600);
    await putProfileImageAs(ivan, 'avatar', portrait.id);
    await putProfileImageAs(ivan, 'cover', shelfPhoto.id);

    const deleted = await request(app)
      .delete('/me')
      .set('Authorization', `Bearer ${ivan.accessToken}`)
      .send({ password: 'secret-1' });

    expect(deleted.status).toBe(204);
    expect((await request(app).get(`/images/${portrait.id}`)).status).toBe(404);
  });
});

describe('PUT and DELETE /users/:id/follow, then GET /users/:id/profile', () => {
  let maria: SignedUp;

  function followAs(follower: SignedUp, userId: number) {
    return request(app)
      .put(`/users/${userId}/follow`)
      .set('Authorization', `Bearer ${follower.accessToken}`);
  }

  function unfollowAs(follower: SignedUp, userId: number) {
    return request(app)
      .delete(`/users/${userId}/follow`)
      .set('Authorization', `Bearer ${follower.accessToken}`);
  }

  beforeEach(async () => {
    maria = await signUp('maria');
  });

  test('counts the follow on both profiles, and tells the follower they follow the user', async () => {
    const response = await followAs(ivan, maria.user.id);

    expect(response.status).toBe(204);
    const mariaSeenByIvan = (await getProfileAs(ivan, maria.user.id)).body.profile;
    expect(mariaSeenByIvan).toMatchObject({ followerCount: 1, followingCount: 0, followedByMe: true });
    const ivanSeenByMaria = (await getProfileAs(maria, ivan.user.id)).body.profile;
    expect(ivanSeenByMaria).toMatchObject({ followerCount: 0, followingCount: 1, followedByMe: false });
  });

  test('stops counting the follow after DELETE', async () => {
    await followAs(ivan, maria.user.id);

    const response = await unfollowAs(ivan, maria.user.id);

    expect(response.status).toBe(204);
    const profile = (await getProfileAs(ivan, maria.user.id)).body.profile;
    expect(profile).toMatchObject({ followerCount: 0, followedByMe: false });
  });

  test('GET /me/following lists the users followed, the one followed last first, a page at a time', async () => {
    const petar = await signUp('petar');
    await followAs(ivan, maria.user.id);
    await followAs(ivan, petar.user.id);

    const listAs = (offset: number) =>
      request(app)
        .get('/me/following')
        .query({ offset, limit: 1 })
        .set('Authorization', `Bearer ${ivan.accessToken}`);
    const firstPage = await listAs(0);
    const secondPage = await listAs(firstPage.body.nextOffset);

    expect(firstPage.status).toBe(200);
    expect(firstPage.body).toEqual({
      users: [{ user: petar.user, avatar: null }],
      nextOffset: 1,
    });
    expect(secondPage.body).toEqual({
      users: [{ user: maria.user, avatar: null }],
      nextOffset: null,
    });
  });

  test('answers 404 USER_NOT_FOUND to a follow of an id nobody has', async () => {
    const response = await followAs(ivan, maria.user.id + 1);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ code: 'USER_NOT_FOUND', message: 'User not found' });
  });

  test("answers 422 CANNOT_FOLLOW_YOURSELF to a follow of the user's own id", async () => {
    const response = await followAs(ivan, ivan.user.id);

    expect(response.status).toBe(422);
    expect(response.body.code).toBe('CANNOT_FOLLOW_YOURSELF');
  });

  test('DELETE /me deletes a user who follows and is followed', async () => {
    await followAs(ivan, maria.user.id);
    await followAs(maria, ivan.user.id);

    const response = await request(app)
      .delete('/me')
      .set('Authorization', `Bearer ${ivan.accessToken}`)
      .send({ password: makeRegistration('ivan').password });

    expect(response.status).toBe(204);
    const profile = (await getProfileAs(maria, maria.user.id)).body.profile;
    expect(profile).toMatchObject({ followerCount: 0, followingCount: 0 });
  });
});

describe('PUT /me/interests, then GET /users', () => {
  test('finds the user by part of their name and an interest they have', async () => {
    const maria = await signUp('maria');
    await signUp('marina');
    const put = await request(app)
      .put('/me/interests')
      .set('Authorization', `Bearer ${maria.accessToken}`)
      .send({ interests: ['React'] });
    const [react] = put.body.interests;

    const response = await request(app)
      .get('/users')
      .query({ query: 'mar', tagId: react.id })
      .set('Authorization', `Bearer ${ivan.accessToken}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      users: [
        {
          user: maria.user,
          bio: '',
          avatar: null,
          interests: [react],
          followedAuthors: [],
          followerCount: 0,
          postCount: 0,
          likeCount: 0,
        },
      ],
      nextOffset: null,
    });
  });
});

type SignedUp = { user: User; email: string; accessToken: string };
