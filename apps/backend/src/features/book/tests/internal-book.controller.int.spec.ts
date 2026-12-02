import request from 'supertest';
import { expect, test } from 'vitest';
import { insertBooks, makeCatalogBook } from '../../../../test/books.ts';
import { createApp } from '../../../create-app.ts';
import { db } from '../../../db/db.ts';

const app = createApp().callback();

function findBookRows() {
  return db
    .selectFrom('book')
    .select(['id', 'openLibraryKey', 'title', 'authorNames', 'firstPublishYear', 'coverId', 'area'])
    .orderBy('id')
    .execute();
}

test("PUT /internal/books adds the new books with the catalog's ids, and updates the others", async () => {
  const [storedId] = await insertBooks([makeCatalogBook({ title: 'Clean Code' })]);
  const stored = { id: storedId!, ...makeCatalogBook({ title: 'Clean Code, 2nd edition' }) };
  const added = { id: storedId! + 10, ...makeCatalogBook({ title: 'Refactoring' }) };

  const response = await request(app).put('/internal/books').send({ books: [stored, added] });

  expect(response.status).toBe(204);
  expect(await findBookRows()).toEqual([stored, added]);
});

test('PUT /internal/books answers 400 INVALID_BODY for a book without a key', async () => {
  const { openLibraryKey: _key, ...withoutKey } = makeCatalogBook();

  const response = await request(app)
    .put('/internal/books')
    .send({ books: [{ id: 1, ...withoutKey }] });

  expect(response.status).toBe(400);
  expect(response.body.code).toBe('INVALID_BODY');
});
