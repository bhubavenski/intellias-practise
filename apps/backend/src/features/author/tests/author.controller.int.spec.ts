import request from 'supertest';
import { expect, test } from 'vitest';
import { insertAuthors } from '../../../../test/authors.ts';
import { makeRegistration } from '../../../../test/users.ts';
import { createApp } from '../../../create-app.ts';
import type { Author } from '../author.schemas.ts';

const app = createApp().callback();

test('GET /authors finds an author in spite of a typo, for a signed-in user', async () => {
  const [dostoevsky] = await insertAuthors(['Fyodor Dostoevsky', 'Leo Tolstoy']);
  const signedUp = await request(app).post('/register').send(makeRegistration('ivan'));

  const response = await request(app)
    .get('/authors')
    .query({ query: 'dostoyevsky' })
    .set('Authorization', `Bearer ${signedUp.body.accessToken}`);

  expect(response.status).toBe(200);
  expect(response.body).toEqual({ authors: [dostoevsky] });
});

test('GET /authors/:openLibraryKey returns the author with the key', async () => {
  const authors = await insertAuthors(['Fyodor Dostoevsky', 'Leo Tolstoy']);
  const [, tolstoy] = authors as [Author, Author];
  const signedUp = await request(app).post('/register').send(makeRegistration('ivan'));

  const response = await request(app)
    .get(`/authors/${tolstoy.openLibraryKey}`)
    .set('Authorization', `Bearer ${signedUp.body.accessToken}`);

  expect(response.status).toBe(200);
  expect(response.body).toEqual({ author: tolstoy });
});
