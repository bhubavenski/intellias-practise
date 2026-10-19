import request from 'supertest';
import { beforeEach, expect, test } from 'vitest';
import { createFakeOpenLibrary, type FakeOpenLibrary } from '../../../../test/fake-open-library.ts';
import { makeRegistration } from '../../../../test/users.ts';
import { createApp } from '../../../create-app.ts';
import { bookRepo } from '../book.repo.ts';
import { createBookService } from '../book.service.ts';

const refactoring = {
  openLibraryKey: 'OL1W',
  title: 'Refactoring',
  authorNames: ['Martin Fowler'],
  firstPublishYear: 1999,
  coverId: null,
};
const cleanCode = {
  openLibraryKey: 'OL17618370W',
  title: 'Clean Code',
  authorNames: ['Robert C. Martin'],
  firstPublishYear: 2008,
  coverId: 8065615,
};

let openLibrary: FakeOpenLibrary;
let app: ReturnType<ReturnType<typeof createApp>['callback']>;
let accessToken: string;

beforeEach(async () => {
  openLibrary = createFakeOpenLibrary([cleanCode]);
  app = createApp({ bookService: createBookService({ bookRepo, openLibrary }) }).callback();
  const signedUp = await request(app).post('/register').send(makeRegistration('ivan'));
  accessToken = signedUp.body.accessToken;
});

function searchBooks(query: string) {
  return request(app).get('/books').query({ query }).set('Authorization', `Bearer ${accessToken}`);
}

test('finds a stored book in spite of a typo, before the books of Open Library', async () => {
  (await bookRepo.upsert(refactoring))._unsafeUnwrap();

  const response = await searchBooks('refactorng');

  expect(response.status).toBe(200);
  expect(response.body.books.map((book: { title: string }) => book.title)).toEqual([
    'Refactoring',
    'Clean Code',
  ]);
});

test("answers the stored books when Open Library can't be reached", async () => {
  (await bookRepo.upsert(refactoring))._unsafeUnwrap();
  openLibrary.isDown = true;

  const response = await searchBooks('refactoring');

  expect(response.status).toBe(200);
  expect(response.body).toEqual({
    books: [
      {
        openLibraryKey: 'OL1W',
        title: 'Refactoring',
        authorNames: ['Martin Fowler'],
        firstPublishYear: 1999,
        coverUrl: null,
      },
    ],
  });
});
