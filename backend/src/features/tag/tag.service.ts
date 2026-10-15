import type { Result } from 'neverthrow';
import type { tagRepo } from './tag.repo.ts';
import type { Tag } from './tag.schemas.ts';

export type TagRepo = Pick<typeof tagRepo, 'findOrCreateByNames' | 'search'>;

export function createTagService(tags: TagRepo) {
  return {
    /** `query` is normalized as searchQuerySchema leaves it. */
    async searchTags(query: string, limit: number): Promise<Result<Tag[], never>> {
      return tags.search(query, limit);
    },

    /**
     * Each name's tag, created when none matches it. Names of one tag become one, in the first's
     * place.
     */
    async findOrCreateTags(names: string[]): Promise<Result<Tag[], never>> {
      const found = await tags.findOrCreateByNames(names);
      return found.map(withoutRepeats);
    },
  };
}

function withoutRepeats(tags: Tag[]): Tag[] {
  const seen = new Set<number>();
  const unique: Tag[] = [];
  for (const tag of tags) {
    if (seen.has(tag.id)) continue;
    seen.add(tag.id);
    unique.push(tag);
  }
  return unique;
}

export type TagService = ReturnType<typeof createTagService>;
