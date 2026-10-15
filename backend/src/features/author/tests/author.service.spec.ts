import { ok } from 'neverthrow';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import { createAuthorService, type AuthorRepo, type AuthorService } from '../author.service.ts';

const evans = {
  id: 1,
  name: 'Eric Evans',
  openLibraryKey: 'OL1A',
  topWork: 'Domain-Driven Design',
};

let repo: Mocked<AuthorRepo>;
let service: AuthorService;

beforeEach(() => {
  repo = { search: vi.fn(async () => ok([evans])) };
  service = createAuthorService(repo);
});

describe('searchAuthors', () => {
  test('searches with the query and the limit', async () => {
    const result = await service.searchAuthors('evans', 5);

    expect(result._unsafeUnwrap()).toEqual([evans]);
    expect(repo.search).toHaveBeenCalledExactlyOnceWith('evans', 5);
  });
});
