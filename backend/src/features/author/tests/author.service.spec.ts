import { ok } from 'neverthrow';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import { createAuthorService, type AuthorRepo, type AuthorService } from '../author.service.ts';

const evans = {
  id: 1,
  name: 'Eric Evans',
  openLibraryKey: 'OL1A',
  topWork: 'Domain-Driven Design',
};

let authorRepo: Mocked<AuthorRepo>;
let authorService: AuthorService;

beforeEach(() => {
  authorRepo = { search: vi.fn(async () => ok([evans])) };
  authorService = createAuthorService(authorRepo);
});

describe('searchAuthors', () => {
  test('searches with the query and the limit', async () => {
    const result = await authorService.searchAuthors('evans', 5);

    expect(result._unsafeUnwrap()).toEqual([evans]);
    expect(authorRepo.search).toHaveBeenCalledExactlyOnceWith('evans', 5);
  });
});
