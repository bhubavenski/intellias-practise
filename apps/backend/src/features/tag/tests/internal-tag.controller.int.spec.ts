import request from 'supertest';
import { expect, test } from 'vitest';
import { tagRepo } from '../../../../test/repos.ts';
import { createApp } from '../../../create-app.ts';

const app = createApp().callback();

test('POST /internal/tags answers the tag of each name, creating the names that match none', async () => {
  const [react] = (await tagRepo.findOrCreateByNames(['React']))._unsafeUnwrap();

  const response = await request(app)
    .post('/internal/tags')
    .send({ names: ['react ', 'Machine  learning'] });

  expect(response.status).toBe(200);
  expect(response.body).toEqual({
    tags: [react, { id: expect.any(Number), name: 'Machine learning' }],
  });
});

test('POST /internal/tags answers 400 INVALID_BODY for an empty list of names', async () => {
  const response = await request(app).post('/internal/tags').send({ names: [] });

  expect(response.status).toBe(400);
  expect(response.body.code).toBe('INVALID_BODY');
});
