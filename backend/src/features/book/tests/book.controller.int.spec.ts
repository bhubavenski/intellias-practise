import request from 'supertest';
import { beforeEach, expect, test } from 'vitest';
import { createAppWithFakes } from '../../../../test/app-with-fakes.ts';
import { insertBooks, insertTags, makeCatalogBook, tagBook } from '../../../../test/books.ts';
import { makeRegistration } from '../../../../test/users.ts';

const cleanCode = makeCatalogBook({ openLibraryKey: 'OL17618370W', title: 'Clean Code' });
const learningReact = makeCatalogBook({ title: 'Learning React', area: 'frontend' });

let app: ReturnType<typeof createAppWithFakes>;
let accessToken: string;

beforeEach(async () => {
  app = createAppWithFakes();
  const signedUp = await request(app).post('/register').send(makeRegistration('ivan'));
  accessToken = signedUp.body.accessToken;
});

function get(path: string, query: Record<string, string> = {}) {
  return request(app).get(path).query(query).set('Authorization', `Bearer ${accessToken}`);
}

test("finds a frontend book by its tag's id and part of its title", async () => {
  const [, reactBookId] = await insertBooks([cleanCode, learningReact]);
  const [react] = await insertTags(['React']);
  await tagBook(reactBookId!, [react!]);

  const response = await get('/books', {
    query: 'learn',
    area: 'frontend',
    tagId: String(react!.id),
  });

  expect(response.status).toBe(200);
  expect(response.body).toEqual({
    books: [
      {
        openLibraryKey: learningReact.openLibraryKey,
        title: 'Learning React',
        authorNames: ['Robert C. Martin'],
        firstPublishYear: 2008,
        coverUrl: 'https://covers.openlibrary.org/b/id/8065615-M.jpg',
        area: 'frontend',
      },
    ],
  });
});

test('returns a book of the catalog with its tags', async () => {
  const [bookId] = await insertBooks([cleanCode]);
  const tags = await insertTags(['Clean code']);
  await tagBook(bookId!, tags);

  const response = await get('/books/OL17618370W');

  expect(response.status).toBe(200);
  expect(response.body.book).toMatchObject({ title: 'Clean Code', tags });
});

test('answers 404 BOOK_NOT_FOUND for a work that Open Library has but the catalog lacks', async () => {
  const response = await get('/books/OL17618370W');

  expect(response.status).toBe(404);
  expect(response.body.code).toBe('BOOK_NOT_FOUND');
});
