import type { DuplicateKey, InvalidRef } from '../../lib/repo/index.ts';
import type { UnknownBook } from '../book/book.errors.ts';
import { UNKNOWN_IMAGE, type UnknownImage } from '../image/image.errors.ts';
import { USER_NOT_FOUND, type UserNotFound } from '../user/user.errors.ts';

export const POST_NOT_FOUND: PostNotFound = { type: 'POST_NOT_FOUND' };

export const NOT_POST_AUTHOR: NotPostAuthor = { type: 'NOT_POST_AUTHOR' };

export const IMAGE_IN_USE: ImageInUse = { type: 'IMAGE_IN_USE' };

export const UNKNOWN_POST: UnknownPost = { type: 'UNKNOWN_POST' };

export const NOT_REPOSTABLE: NotRepostable = { type: 'NOT_REPOSTABLE' };

export const MISSING_TITLE: MissingTitle = { type: 'MISSING_TITLE' };

/** What a failed write of a post means, by the key that its constraint is on. */
export function toWriteError(
  error: DuplicateKey | InvalidRef
): UserNotFound | UnknownImage | ImageInUse {
  if (error.type === 'DUPLICATE_KEY' && error.key === 'coverImageId') return IMAGE_IN_USE;
  // The author was deleted after their token was issued.
  if (error.key === 'authorId') return USER_NOT_FOUND;
  // The cover was deleted after it was checked.
  if (error.key === 'coverImageId') return UNKNOWN_IMAGE;
  throw new Error('Unexpected failure to write a post', { cause: error });
}

/** What a failed like means, by the key that its foreign key is on. */
export function toLikeError(error: InvalidRef): UserNotFound | PostNotFound {
  // The user was deleted after their token was issued.
  if (error.key === 'userId') return USER_NOT_FOUND;
  // The post was deleted after it was read.
  if (error.key === 'contentId') return POST_NOT_FOUND;
  throw new Error('Unexpected failure to like a post', { cause: error });
}

export type PostNotFound = { type: 'POST_NOT_FOUND' };

export type NotPostAuthor = { type: 'NOT_POST_AUTHOR' };

export type ImageInUse = { type: 'IMAGE_IN_USE' };

export type UnknownPost = { type: 'UNKNOWN_POST' };

export type NotRepostable = { type: 'NOT_REPOSTABLE' };

/** An edit that leaves a post that isn't a repost without a title. */
export type MissingTitle = { type: 'MISSING_TITLE' };

/** What can be wrong with a draft's cover or book, or with its author. */
export type DraftError = UserNotFound | UnknownImage | ImageInUse | UnknownBook;
