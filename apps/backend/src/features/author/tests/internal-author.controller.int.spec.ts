import request from 'supertest';
import { expect, test } from 'vitest';
import { insertAuthors } from '../../../../test/authors.ts';
import { createApp } from '../../../create-app.ts';
import { db } from '../../../db/db.ts';

const app = createApp().callback();

function findAuthorRows() {
  return db.selectFrom('author').selectAll().orderBy('id').execute();
}

test("PUT /internal/authors adds the new authors with the catalog's ids, and updates the others", async () => {
  const [evans] = await insertAuthors(['Eric Evans']);
  const renamed = { ...evans!, name: 'Eric J. Evans' };
  const added = {
    id: evans!.id + 10,
    name: 'Kent Beck',
    openLibraryKey: 'OL900001A',
    topWork: null,
  };

  const response = await request(app)
    .put('/internal/authors')
    .send({ authors: [renamed, added] });

  expect(response.status).toBe(204);
  expect(await findAuthorRows()).toEqual([renamed, added]);
});

test('PUT /internal/authors answers 400 INVALID_BODY for a key that is not an author key', async () => {
  const response = await request(app)
    .put('/internal/authors')
    .send({ authors: [{ id: 1, name: 'Eric Evans', openLibraryKey: 'OL1W', topWork: null }] });

  expect(response.status).toBe(400);
  expect(response.body.code).toBe('INVALID_BODY');
});
