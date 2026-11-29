import { beforeEach, describe, expect, test } from 'vitest';
import { insertBooks, makeCatalogBook } from '../../../../test/books.ts';
import { insertImageRow } from '../../../../test/images-db.ts';
import { makeNewUser } from '../../../../test/users.ts';
import { db } from '../../../db/db.ts';
import type { BookReviewDraft } from '../book.schemas.ts';
import { bookReviewRepo, userRepo } from '../../../../test/repos.ts';
import { USER_NOT_FOUND } from '../../user/user.errors.ts';
import { BOOK_NOT_FOUND } from '../book.errors.ts';

let ivanId: number;
let mariaId: number;
let bookId: number;

beforeEach(async () => {
  ivanId = (await userRepo.create(makeNewUser('ivan')))._unsafeUnwrap().id;
  mariaId = (await userRepo.create(makeNewUser('maria')))._unsafeUnwrap().id;
  [bookId] = (await insertBooks([makeCatalogBook()])) as [number];
});

function makeDraft(overall: number, text = ''): BookReviewDraft {
  return {
    scores: {
      overall,
      difficulty: null,
      depth: null,
      relevance: null,
      applicability: null,
      timeliness: null,
    },
    text,
  };
}

describe('save', () => {
  test("writes the user's review with the reviewer's name", async () => {
    const saved = await bookReviewRepo.save(ivanId, bookId, makeDraft(5, 'Read it twice.'));
    const id = saved._unsafeUnwrap();

    const review = (await bookReviewRepo.findById(id))._unsafeUnwrap();
    expect(review).toMatchObject({
      id,
      reviewer: { id: ivanId, name: 'ivan' },
      scores: { overall: 5, difficulty: null },
      text: 'Read it twice.',
    });
  });

  test("replaces the scores and the text of the user's review, keeping its id", async () => {
    const saved = await bookReviewRepo.save(ivanId, bookId, makeDraft(3, 'Too long.'));
    const id = saved._unsafeUnwrap();

    const again = (await bookReviewRepo.save(ivanId, bookId, makeDraft(4)))._unsafeUnwrap();

    const review = (await bookReviewRepo.findById(id))._unsafeUnwrap();
    expect(again).toBe(id);
    expect(review).toMatchObject({ scores: { overall: 4 }, text: '' });
  });

  test('returns BOOK_NOT_FOUND for a book that is gone', async () => {
    const result = await bookReviewRepo.save(ivanId, bookId + 1, makeDraft(5));

    expect(result._unsafeUnwrapErr()).toEqual(BOOK_NOT_FOUND);
  });

  test('returns USER_NOT_FOUND for a reviewer that does not exist', async () => {
    const result = await bookReviewRepo.save(mariaId + 1, bookId, makeDraft(5));

    expect(result._unsafeUnwrapErr()).toEqual(USER_NOT_FOUND);
  });
});

describe('findById', () => {
  test("returns the reviewer's avatar", async () => {
    const portrait = await insertImageRow(ivanId);
    await db
      .updateTable('user')
      .set({ avatarImageId: portrait.id })
      .where('id', '=', ivanId)
      .execute();
    const id = (await bookReviewRepo.save(ivanId, bookId, makeDraft(5)))._unsafeUnwrap();

    const review = (await bookReviewRepo.findById(id))._unsafeUnwrap();
    expect(review?.reviewer).toEqual({
      id: ivanId,
      name: 'ivan',
      avatar: { id: portrait.id, width: 1600, height: 900 },
    });
  });

  test('returns a null avatar for a reviewer without one', async () => {
    const id = (await bookReviewRepo.save(ivanId, bookId, makeDraft(5)))._unsafeUnwrap();

    const review = (await bookReviewRepo.findById(id))._unsafeUnwrap();
    expect(review?.reviewer).toEqual({ id: ivanId, name: 'ivan', avatar: null });
  });
});

describe('findPage', () => {
  test('answers the newest reviews first, and the `before` of the next page', async () => {
    const [olderBook] = (await insertBooks([makeCatalogBook()])) as [number];
    const first = (await bookReviewRepo.save(ivanId, bookId, makeDraft(5)))._unsafeUnwrap();
    const second = (await bookReviewRepo.save(mariaId, bookId, makeDraft(4)))._unsafeUnwrap();
    await bookReviewRepo.save(mariaId, olderBook, makeDraft(1));

    const page = (await bookReviewRepo.findPage(bookId, undefined, 1))._unsafeUnwrap();
    const next = (await bookReviewRepo.findPage(bookId, page.nextBefore!, 1))._unsafeUnwrap();

    expect(page.reviews.map((review) => review.id)).toEqual([second]);
    expect(page.nextBefore).toBe(second);
    expect(next.reviews.map((review) => review.id)).toEqual([first]);
    expect(next.nextBefore).toBeNull();
  });
});

describe('delete', () => {
  test("deletes the user's review only", async () => {
    await bookReviewRepo.save(ivanId, bookId, makeDraft(5));
    await bookReviewRepo.save(mariaId, bookId, makeDraft(4));

    await bookReviewRepo.delete(ivanId, bookId);

    expect((await bookReviewRepo.findByUser(ivanId, bookId))._unsafeUnwrap()).toBeUndefined();
    expect((await bookReviewRepo.findByUser(mariaId, bookId))._unsafeUnwrap()).toBeDefined();
  });
});
