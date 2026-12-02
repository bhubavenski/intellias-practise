import request from 'supertest';
import { expect, test } from 'vitest';
import { createApp } from '../../../create-app.ts';
import { tagRepo } from '../../../../test/repos.ts';

const app = createApp().callback();

test('GET /tags finds a tag in spite of a typo, without a token', async () => {
  await tagRepo.findOrCreateByNames(['Software Architecture', 'Law']);

  const response = await request(app).get('/tags').query({ query: 'arhitecture' });

  expect(response.status).toBe(200);
  expect(response.body).toEqual({
    tags: [{ id: expect.any(Number), name: 'Software Architecture' }],
  });
});
