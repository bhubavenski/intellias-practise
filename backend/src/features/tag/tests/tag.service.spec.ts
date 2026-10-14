import { ok } from 'neverthrow';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import { createTagService, type TagRepo, type TagService } from '../tag.service.ts';

const law = { id: 1, name: 'Law' };
const ethics = { id: 2, name: 'Ethics' };

let repo: Mocked<TagRepo>;
let service: TagService;

beforeEach(() => {
  repo = { findOrCreateByNames: vi.fn(), search: vi.fn(async () => ok([law])) };
  service = createTagService(repo);
});

describe('findOrCreateTags', () => {
  test('returns each tag once, in the place of its first name', async () => {
    repo.findOrCreateByNames.mockImplementation(async () => ok([law, ethics, law]));

    const result = await service.findOrCreateTags(['Law', 'Ethics', 'law']);

    expect(result._unsafeUnwrap()).toEqual([law, ethics]);
    expect(repo.findOrCreateByNames).toHaveBeenCalledExactlyOnceWith(['Law', 'Ethics', 'law']);
  });
});

describe('searchTags', () => {
  test('searches with the query and the limit', async () => {
    const result = await service.searchTags('law', 5);

    expect(result._unsafeUnwrap()).toEqual([law]);
    expect(repo.search).toHaveBeenCalledExactlyOnceWith('law', 5);
  });
});
