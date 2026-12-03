import request from 'supertest';
import { beforeEach, expect, test } from 'vitest';
import { createTestAccessToken } from '../../../../test/access-token.ts';
import { insertBooks, insertTags, makeCatalogBook, tagBook } from '../../../../test/books.ts';
import {
  createFakeCoreServiceClient,
  type FakeCoreServiceClient,
} from '../../../../test/fake-core-service-client.ts';
import { bookRepo, bookReviewRepo, userRepo } from '../../../../test/repos.ts';
import { makeCoreServiceUser } from '../../../../test/users.ts';
import { createApp } from '../../../create-app.ts';
import type { UserWithInterests } from '../../core-service-client/index.ts';
import { createUserService } from '../../user/index.ts';
import { createBookService } from '../book.service.ts';

const cleanCode = makeCatalogBook({ openLibraryKey: 'OL17618370W', title: 'Clean Code' });
const learningReact = makeCatalogBook({ title: 'Learning React', area: 'frontend' });

let coreServiceClient: FakeCoreServiceClient;
let app: ReturnType<ReturnType<typeof createApp>['callback']>;
let ivan: SignedUp;

beforeEach(() => {
  coreServiceClient = createFakeCoreServiceClient();
  const userService = createUserService({ userRepo, coreServiceClient });
  const bookService = createBookService({ bookRepo, bookReviewRepo, userService });
  app = createApp({ bookService }).callback();
  ivan = makeSignedInReader(7, 'ivan');
});

/** A user whom core-service has, with an access token of theirs. */
function makeSignedInReader(
  id: number,
  name: string,
  fields: Partial<UserWithInterests> = {}
): SignedUp {
  coreServiceClient.addUser(makeCoreServiceUser(id, name, fields));
  return { id, accessToken: createTestAccessToken(id) };
}

function get(user: SignedUp, path: string, query: Record<string, string> = {}) {
  return request(app).get(path).query(query).set('Authorization', `Bearer ${user.accessToken}`);
}

function saveReview(user: SignedUp, key: string, review: object) {
  return request(app)
    .put(`/books/${key}/review`)
    .set('Authorization', `Bearer ${user.accessToken}`)
    .send(review);
}

test("finds a frontend book by its tag's id and part of its title, with the total", async () => {
  const [, reactBookId] = await insertBooks([cleanCode, learningReact]);
  const [react] = await insertTags(['React']);
  await tagBook(reactBookId!, [react!]);

  const response = await get(ivan, '/books', {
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
        rating: { average: null, count: 0 },
      },
    ],
    total: 1,
  });
});

test("counts two reviews in the book's summary and the list, and shows the reviewer their own", async () => {
  await insertBooks([cleanCode]);
  const maria = makeSignedInReader(8, 'maria');

  await saveReview(ivan, 'OL17618370W', { scores: { overall: 5, difficulty: 2 }, text: 'Twice.' });
  await saveReview(maria, 'OL17618370W', { scores: { overall: 4 } });

  const book = (await get(ivan, '/books/OL17618370W')).body.book;
  const reviews = (await get(ivan, '/books/OL17618370W/reviews')).body.reviews;
  const list = (await get(ivan, '/books')).body.books;
  expect(book.ratingSummary.overall).toEqual({ average: 4.5, count: 2 });
  expect(book.ratingSummary.difficulty).toEqual({ average: 2, count: 1 });
  expect(book.myReview).toMatchObject({ reviewer: { id: ivan.id, name: 'ivan' }, text: 'Twice.' });
  expect(reviews.map((review: { reviewer: { name: string } }) => review.reviewer.name)).toEqual([
    'maria',
    'ivan',
  ]);
  expect(list[0].rating).toEqual({ average: 4.5, count: 2 });
});

test('changes the review on a second save, and leaves no review after a delete', async () => {
  await insertBooks([cleanCode]);
  const first = await saveReview(ivan, 'OL17618370W', { scores: { overall: 2 } });

  const second = await saveReview(ivan, 'OL17618370W', { scores: { overall: 4 } });
  const afterSave = (await get(ivan, '/books/OL17618370W')).body.book;
  await request(app)
    .delete('/books/OL17618370W/review')
    .set('Authorization', `Bearer ${ivan.accessToken}`);
  const afterDelete = (await get(ivan, '/books/OL17618370W')).body.book;

  expect(second.body.review.id).toBe(first.body.review.id);
  expect(afterSave.ratingSummary.overall).toEqual({ average: 4, count: 1 });
  expect(afterDelete.myReview).toBeNull();
  expect(afterDelete.ratingSummary.overall).toEqual({ average: null, count: 0 });
});

test("recommends the books of the user's interests first, with the tags that match", async () => {
  const [, reactBookId] = await insertBooks([cleanCode, learningReact]);
  const [react] = await insertTags(['React']);
  await tagBook(reactBookId!, [react!]);
  const elena = makeSignedInReader(9, 'elena', { interestTagIds: [react!.id] });

  const response = await get(elena, '/books/recommendations');

  expect(response.status).toBe(200);
  expect(response.body.recommendations).toEqual([
    { book: expect.objectContaining({ title: 'Learning React' }), matchingTags: [react] },
    { book: expect.objectContaining({ title: 'Clean Code' }), matchingTags: [] },
  ]);
});

test('counts the books of each area and tag', async () => {
  const [, reactBookId] = await insertBooks([cleanCode, learningReact]);
  const [react] = await insertTags(['React']);
  await tagBook(reactBookId!, [react!]);

  const response = await get(ivan, '/books/counts');

  expect(response.status).toBe(200);
  expect(response.body.areas).toContainEqual(
    expect.objectContaining({ area: 'frontend', bookCount: 1 })
  );
  expect(response.body.tags).toEqual([{ tag: react, bookCount: 1 }]);
});

test('copies the reviewer from core-service with their first review, and shows their avatar', async () => {
  await insertBooks([cleanCode]);
  const portrait = { id: '0b7e2f4e-6f6c-4a5e-9d55-3c1f2a8b9e01', width: 400, height: 400 };
  const maria = makeSignedInReader(8, 'maria', { avatar: portrait });

  const saved = await saveReview(maria, 'OL17618370W', { scores: { overall: 4 } });

  expect(saved.status).toBe(200);
  expect(saved.body.review.reviewer).toEqual({ id: 8, name: 'maria', avatar: portrait });
});

test('answers 401 INVALID_ACCESS_TOKEN to a review by a user whom core-service does not have', async () => {
  await insertBooks([cleanCode]);

  const saved = await saveReview(
    { id: 99, accessToken: createTestAccessToken(99) },
    'OL17618370W',
    { scores: { overall: 4 } }
  );

  expect(saved.status).toBe(401);
  expect(saved.body.code).toBe('INVALID_ACCESS_TOKEN');
});

test('answers 404 BOOK_NOT_FOUND for a work that Open Library has but the catalog lacks', async () => {
  const response = await get(ivan, '/books/OL17618370W');

  expect(response.status).toBe(404);
  expect(response.body.code).toBe('BOOK_NOT_FOUND');
});

type SignedUp = { id: number; accessToken: string };
