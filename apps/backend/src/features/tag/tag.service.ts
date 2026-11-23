import type { Result } from 'neverthrow';
import type { createTagRepo } from './tag.repo.ts';
import type { Tag } from './tag.schemas.ts';
import { withoutRepeats } from './tag.utils.ts';

export function createTagService(tagRepo: TagRepo) {
  return {
    /** Forwards to tagRepo.search. */
    async getTagsBy(approximateName: string, limit: number): Promise<Result<Tag[], never>> {
      return tagRepo.search(approximateName, limit);
    },

    /**
     * Each name's tag, created when none matches it. Names of one tag become one, in the first's
     * place.
     */
    async findOrCreateTags(names: string[]): Promise<Result<Tag[], never>> {
      const found = await tagRepo.findOrCreateByNames(names);
      return found.map(withoutRepeats);
    },
  };
}

export type TagRepo = Pick<ReturnType<typeof createTagRepo>, 'findOrCreateByNames' | 'search'>;

export type TagService = ReturnType<typeof createTagService>;
