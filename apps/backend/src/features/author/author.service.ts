import { err, ok, type Result } from 'neverthrow';
import type { authorRepo } from './author.repo.ts';
import type { Author } from './author.schemas.ts';

export type AuthorRepo = Pick<typeof authorRepo, 'search' | 'findByKey'>;

export type AuthorNotFound = { type: 'AUTHOR_NOT_FOUND' };

const AUTHOR_NOT_FOUND: AuthorNotFound = { type: 'AUTHOR_NOT_FOUND' };

export function createAuthorService(authorRepo: AuthorRepo) {
  return {
    /** `query` is normalized as searchQuerySchema leaves it. */
    async searchAuthors(query: string, limit: number): Promise<Result<Author[], never>> {
      return authorRepo.search(query, limit);
    },

    async getAuthor(openLibraryKey: string): Promise<Result<Author, AuthorNotFound>> {
      const found = await authorRepo.findByKey(openLibraryKey);
      return found.andThen((author) => (author ? ok(author) : err(AUTHOR_NOT_FOUND)));
    },
  };
}

export type AuthorService = ReturnType<typeof createAuthorService>;
