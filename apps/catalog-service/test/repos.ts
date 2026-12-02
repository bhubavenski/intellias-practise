import { db } from '../src/db/db.ts';
import { createAuthorRepo } from '../src/features/author/author.repo.ts';
import { createBookReviewRepo } from '../src/features/book/book-review.repo.ts';
import { createBookRepo } from '../src/features/book/book.repo.ts';
import { createUserRepo } from '../src/features/user/user.repo.ts';

// The repos on the test database, which the integration tests write their rows with and check.
export const authorRepo = createAuthorRepo(db);
export const bookReviewRepo = createBookReviewRepo(db);
export const bookRepo = createBookRepo(db);
export const userRepo = createUserRepo(db);
