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
  authorRepo = {
    search: vi.fn(async () => ok([evans])),
    findByKey: vi.fn(async () => ok(evans)),
    saveCopies: vi.fn(async () => ok(undefined)),
  };
  authorService = createAuthorService(authorRepo);
});

describe('getAuthorsBy', () => {
  test('searches with the query and the limit', async () => {
    const result = await authorService.getAuthorsBy('evans', 5);

    expect(result._unsafeUnwrap()).toEqual([evans]);
    expect(authorRepo.search).toHaveBeenCalledExactlyOnceWith('evans', 5);
  });
});

describe('getAuthorBy', () => {
  test('returns the author with the key', async () => {
    const result = await authorService.getAuthorBy('OL1A');

    expect(result._unsafeUnwrap()).toEqual(evans);
    expect(authorRepo.findByKey).toHaveBeenCalledExactlyOnceWith('OL1A');
  });

  test('returns AUTHOR_NOT_FOUND for a key that no author has', async () => {
    authorRepo.findByKey.mockResolvedValue(ok(undefined));

    const result = await authorService.getAuthorBy('OL999A');

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'AUTHOR_NOT_FOUND' });
  });
});
