import type { UnknownBook } from '../book/book.errors.ts';
import type { UnknownImage } from '../image/image.errors.ts';
import type { UserNotFound } from '../user/user.errors.ts';

export const POST_NOT_FOUND: PostNotFound = { type: 'POST_NOT_FOUND' };

export const NOT_POST_AUTHOR: NotPostAuthor = { type: 'NOT_POST_AUTHOR' };

export const IMAGE_IN_USE: ImageInUse = { type: 'IMAGE_IN_USE' };

export const UNKNOWN_POST: UnknownPost = { type: 'UNKNOWN_POST' };

export const NOT_REPOSTABLE: NotRepostable = { type: 'NOT_REPOSTABLE' };

export const MISSING_TITLE: MissingTitle = { type: 'MISSING_TITLE' };

export const IDEMPOTENCY_KEY_TAKEN: IdempotencyKeyTaken = { type: 'IDEMPOTENCY_KEY_TAKEN' };

export type PostNotFound = { type: 'POST_NOT_FOUND' };

export type NotPostAuthor = { type: 'NOT_POST_AUTHOR' };

export type ImageInUse = { type: 'IMAGE_IN_USE' };

export type UnknownPost = { type: 'UNKNOWN_POST' };

export type NotRepostable = { type: 'NOT_REPOSTABLE' };

/** Another request with the same idempotency key has published its post. */
export type IdempotencyKeyTaken = { type: 'IDEMPOTENCY_KEY_TAKEN' };

/** An edit that leaves a post that isn't a repost without a title. */
export type MissingTitle = { type: 'MISSING_TITLE' };

/** What can be wrong with a draft's cover or book, or with its author. */
export type DraftError = UserNotFound | UnknownImage | ImageInUse | UnknownBook;
