import request from 'supertest';
import { beforeEach, expect, test } from 'vitest';
import { createAppWithFakes } from '../../../../test/app-with-fakes.ts';
import {
  addInterests,
  insertBooks,
  insertTags,
  makeCatalogBook,
  tagBook,
} from '../../../../test/books.ts';
import { makeRegistration } from '../../../../test/users.ts';

const cleanCode = makeCatalogBook({ openLibraryKey: 'OL17618370W', title: 'Clean Code' });
const learningReact = makeCatalogBook({ title: 'Learning React', area: 'frontend' });

let app: ReturnType<typeof createAppWithFakes>;
let ivan: SignedUp;

beforeEach(async () => {
  app = createAppWithFakes();
  ivan = await signUp('ivan');
});

async function signUp(name: string): Promise<SignedUp> {
  const response = await request(app).post('/register').send(makeRegistration(name));
  return { id: response.body.user.id, accessToken: response.body.accessToken };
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
  const maria = await signUp('maria');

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
  await addInterests(ivan.id, [react!]);

  const response = await get(ivan, '/books/recommendations');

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

test('answers 404 BOOK_NOT_FOUND for a work that Open Library has but the catalog lacks', async () => {
  const response = await get(ivan, '/books/OL17618370W');

  expect(response.status).toBe(404);
  expect(response.body.code).toBe('BOOK_NOT_FOUND');
});

type SignedUp = { id: number; accessToken: string };
