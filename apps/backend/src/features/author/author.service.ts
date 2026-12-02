import type { Result } from 'neverthrow';
import type { createAuthorRepo } from './author.repo.ts';
import type { Author } from './author.schemas.ts';

export function createAuthorService(authorRepo: AuthorRepo) {
  return {
    /** Forwards to authorRepo.saveCopies. */
    async saveAuthorCopies(authors: Author[]): Promise<Result<void, never>> {
      return authorRepo.saveCopies(authors);
    },
  };
}

export type AuthorRepo = Pick<ReturnType<typeof createAuthorRepo>, 'saveCopies'>;

export type AuthorService = ReturnType<typeof createAuthorService>;
