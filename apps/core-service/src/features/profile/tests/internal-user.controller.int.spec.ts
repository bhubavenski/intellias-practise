import request from 'supertest';
import { beforeEach, describe, expect, test } from 'vitest';
import { insertImageRow } from '../../../../test/images-db.ts';
import { interestRepo, profileImageRepo, tagRepo, userRepo } from '../../../../test/repos.ts';
import { makeNewUser } from '../../../../test/users.ts';
import { createApp } from '../../../create-app.ts';

const app = createApp().callback();

let ivanId: number;
let mariaId: number;

beforeEach(async () => {
  ivanId = (await userRepo.create(makeNewUser('ivan')))._unsafeUnwrap().id;
  mariaId = (await userRepo.create(makeNewUser('maria')))._unsafeUnwrap().id;
});

describe('GET /internal/users', () => {
  test('answers the users with the ids, with their avatars and their interests in order', async () => {
    const avatar = await insertImageRow(ivanId);
    await profileImageRepo.replaceForUser(ivanId, 'avatar', avatar);
    const tags = (await tagRepo.findOrCreateByNames(['Law', 'Ethics']))._unsafeUnwrap();
    const interestTagIds = tags.map((tag) => tag.id).reverse();
    await interestRepo.replaceForUser(ivanId, interestTagIds);

    const response = await request(app).get('/internal/users').query({ userId: ivanId });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      users: [
        {
          id: ivanId,
          name: 'ivan',
          avatar: { id: avatar.id, width: avatar.width, height: avatar.height },
          interestTagIds,
        },
      ],
    });
  });

  test('answers the users with the ids or the names, by name', async () => {
    const response = await request(app)
      .get('/internal/users')
      .query({ userId: [mariaId], name: ['ivan', 'nobody'] });

    expect(response.status).toBe(200);
    expect(response.body.users.map((user: { id: number }) => user.id)).toEqual([ivanId, mariaId]);
  });

  test('answers no users when neither ids nor names are given', async () => {
    const response = await request(app).get('/internal/users');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ users: [] });
  });

  test('answers 400 INVALID_QUERY for an id that is not a positive integer', async () => {
    const response = await request(app).get('/internal/users').query({ userId: 'ivan' });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('INVALID_QUERY');
  });
});
