import { ok } from 'neverthrow';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import { createTagService, type TagRepo, type TagService } from '../tag.service.ts';

const law = { id: 1, name: 'Law' };
const ethics = { id: 2, name: 'Ethics' };

let tagRepo: Mocked<TagRepo>;
let tagService: TagService;

beforeEach(() => {
  tagRepo = { findOrCreateByNames: vi.fn(), search: vi.fn(async () => ok([law])) };
  tagService = createTagService(tagRepo);
});

describe('findOrCreateTags', () => {
  test('returns each tag once, in the place of its first name', async () => {
    tagRepo.findOrCreateByNames.mockImplementation(async () => ok([law, ethics, law]));

    const result = await tagService.findOrCreateTags(['Law', 'Ethics', 'law']);

    expect(result._unsafeUnwrap()).toEqual([law, ethics]);
    expect(tagRepo.findOrCreateByNames).toHaveBeenCalledExactlyOnceWith(['Law', 'Ethics', 'law']);
  });
});

describe('searchTags', () => {
  test('searches with the query and the limit', async () => {
    const result = await tagService.searchTags('law', 5);

    expect(result._unsafeUnwrap()).toEqual([law]);
    expect(tagRepo.search).toHaveBeenCalledExactlyOnceWith('law', 5);
  });
});
