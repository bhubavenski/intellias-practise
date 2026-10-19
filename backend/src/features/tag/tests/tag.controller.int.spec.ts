import request from 'supertest';
import { expect, test } from 'vitest';
import { makeRegistration } from '../../../../test/users.ts';
import { createApp } from '../../../create-app.ts';
import { tagRepo } from '../tag.repo.ts';

const app = createApp().callback();

test('GET /tags finds a tag in spite of a typo, for a signed-in user', async () => {
  await tagRepo.findOrCreateByNames(['Software Architecture', 'Law']);
  const signedUp = await request(app).post('/register').send(makeRegistration('ivan'));

  const response = await request(app)
    .get('/tags')
    .query({ query: 'arhitecture' })
    .set('Authorization', `Bearer ${signedUp.body.accessToken}`);

  expect(response.status).toBe(200);
  expect(response.body).toEqual({
    tags: [{ id: expect.any(Number), name: 'Software Architecture' }],
  });
});
