import type { Result } from 'neverthrow';
import type { authorRepo } from './author.repo.ts';
import type { Author } from './author.schemas.ts';

export type AuthorRepo = Pick<typeof authorRepo, 'search'>;

export function createAuthorService(authorRepo: AuthorRepo) {
  return {
    /** `query` is normalized as searchQuerySchema leaves it. */
    async searchAuthors(query: string, limit: number): Promise<Result<Author[], never>> {
      return authorRepo.search(query, limit);
    },
  };
}

export type AuthorService = ReturnType<typeof createAuthorService>;
