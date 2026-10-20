import { skipToken, useQueries, useQuery } from '@tanstack/react-query';
import type { BookDetails, Tag } from '~/api/generated';
import { unwrapOrThrow } from '~/api/query';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { fetchBook } from '~/features/book/book.data';
import { findTags } from '~/features/catalog/catalog.data';
import { normalizeTagName } from '~/features/catalog/tag-names';
import type { FeedAddress } from './feed-address';
import type { FeedFilterParams } from './feed.queries';

/** The shortest query that the tag search takes. */
const MIN_TAG_QUERY_LENGTH = 2;

export type ChosenFilters = {
  /** The filters as the feeds take them, once every chosen tag's id is known. */
  params: FeedFilterParams | undefined;
  /** A chosen tag that no post can have, since the catalog has no tag of its name. */
  hasUnknownTag: boolean;
  /** The chosen book's title, once it's loaded. */
  bookTitle: string | undefined;
};

/** The filters of the address, with the ids of its tags, which it keeps by name. */
export function useChosenFilters(address: FeedAddress, isSignedIn: boolean): ChosenFilters {
  const tagQueries = useQueries({
    queries: address.tagNames.map((name) => ({
      queryKey: ['tag-by-name', normalizeTagName(name)],
      queryFn: isSignedIn ? () => findTagByName(name) : skipToken,
    })),
  });
  const { bookKey } = address;
  const book = useQuery<BookDetails>({
    queryKey: ['book', bookKey],
    queryFn:
      isSignedIn && bookKey !== undefined
        ? () => unwrapOrThrow(withFreshAccessToken(() => fetchBook(bookKey)))
        : skipToken,
  });
  const foundTags = tagQueries.map((query) => query.data);
  const areTagsFound = tagQueries.every((query) => query.isSuccess);
  const hasUnknownTag = foundTags.some((tag) => tag === null);
  const tagIds = foundTags.flatMap((tag) => (tag ? [tag.id] : []));
  const params = areTagsFound ? toFilterParams(address, tagIds) : undefined;

  return { params, hasUnknownTag, bookTitle: book.data?.title };
}

/** The catalog's tag of this name, or `null` when it has none. A failed search finds none too. */
async function findTagByName(name: string): Promise<Tag | null> {
  const normalized = normalizeTagName(name);
  if (normalized.length < MIN_TAG_QUERY_LENGTH) return null;

  const found = await withFreshAccessToken(() => findTags(normalized)).unwrapOr([]);
  return found.find((tag) => normalizeTagName(tag.name) === normalized) ?? null;
}

function toFilterParams(address: FeedAddress, tagIds: number[]): FeedFilterParams {
  const params: FeedFilterParams = {};
  const query = address.query.trim();
  // The API takes a query of 2 characters or more.
  if (query.length >= 2) params.query = query;
  if (tagIds.length > 0) params.tagId = tagIds;
  if (address.bookKey) params.bookKey = address.bookKey;
  if (address.area) params.area = [address.area];
  if (address.period) params.period = address.period;
  return params;
}
