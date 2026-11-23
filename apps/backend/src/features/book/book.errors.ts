import type { InvalidRef } from '../../lib/repo/index.ts';
import { USER_NOT_FOUND, type UserNotFound } from '../user/user.errors.ts';

export const UNKNOWN_BOOK: UnknownBook = { type: 'UNKNOWN_BOOK' };

export const BOOK_NOT_FOUND: BookNotFound = { type: 'BOOK_NOT_FOUND' };

/** What a failed save of a review means, by the key that its foreign key is on. */
export function toSaveError(error: InvalidRef): BookNotFound | UserNotFound {
  // The reviewer was deleted after their token was issued.
  if (error.key === 'userId') return USER_NOT_FOUND;
  // The book was deleted after it was read.
  if (error.key === 'bookId') return BOOK_NOT_FOUND;
  throw new Error('Unexpected failure to save a review', { cause: error });
}

export type UnknownBook = { type: 'UNKNOWN_BOOK' };

export type BookNotFound = { type: 'BOOK_NOT_FOUND' };
