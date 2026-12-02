import { err, ok, type Result } from 'neverthrow';
import { AUTHOR_NOT_FOUND, type AuthorNotFound } from './author.errors.ts';
import type { createAuthorRepo } from './author.repo.ts';
import type { Author } from './author.schemas.ts';

export function createAuthorService(authorRepo: AuthorRepo) {
  return {
    /** Forwards to authorRepo.search. */
    async getAuthorsBy(approximateName: string, limit: number): Promise<Result<Author[], never>> {
      return authorRepo.search(approximateName, limit);
    },

    /** Forwards to authorRepo.saveCopies. */
    async saveAuthorCopies(authors: Author[]): Promise<Result<void, never>> {
      return authorRepo.saveCopies(authors);
    },

    async getAuthorBy(openLibraryKey: string): Promise<Result<Author, AuthorNotFound>> {
      const found = await authorRepo.findByKey(openLibraryKey);
      return found.andThen((author) => (author ? ok(author) : err(AUTHOR_NOT_FOUND)));
    },
  };
}

export type AuthorRepo = Pick<
  ReturnType<typeof createAuthorRepo>,
  'search' | 'findByKey' | 'saveCopies'
>;

export type AuthorService = ReturnType<typeof createAuthorService>;
