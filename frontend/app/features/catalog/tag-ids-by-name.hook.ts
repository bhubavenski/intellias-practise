import { skipToken, useQueries } from '@tanstack/react-query';
import type { Tag } from '~/api/generated';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { findTags } from './catalog.data';
import { normalizeTagName } from './tag-names';

/** The shortest query that the tag search takes. */
const MIN_TAG_QUERY_LENGTH = 2;

export type TagIdsByName = {
  /** `undefined` until every name is looked up. */
  tagIds: number[] | undefined;
  /** A name that the catalog has no tag of, so that nothing can have it. */
  hasUnknownTag: boolean;
};

/** The ids of the catalog's tags of these names, for an address that keeps tags by name. */
export function useTagIdsByName(names: string[], isSignedIn: boolean): TagIdsByName {
  const tagQueries = useQueries({
    queries: names.map((name) => ({
      queryKey: ['tag-by-name', normalizeTagName(name)],
      queryFn: isSignedIn ? () => findTagByName(name) : skipToken,
    })),
  });
  const foundTags = tagQueries.map((query) => query.data);
  const areTagsFound = tagQueries.every((query) => query.isSuccess);
  const hasUnknownTag = foundTags.some((tag) => tag === null);
  const tagIds = foundTags.flatMap((tag) => (tag ? [tag.id] : []));

  return { tagIds: areTagsFound ? tagIds : undefined, hasUnknownTag };
}

/** The catalog's tag of this name, or `null` when it has none. A failed search finds none too. */
async function findTagByName(name: string): Promise<Tag | null> {
  const normalized = normalizeTagName(name);
  if (normalized.length < MIN_TAG_QUERY_LENGTH) return null;

  const found = await withFreshAccessToken(() => findTags(normalized)).unwrapOr([]);
  return found.find((tag) => normalizeTagName(tag.name) === normalized) ?? null;
}
