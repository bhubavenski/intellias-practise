import { useBookTitle } from '~/features/book/book-title.hook';
import { useTagIdsByName } from '~/features/catalog/tag-ids-by-name.hook';
import type { FeedAddress } from './feed-address';
import type { FeedFilterParams } from './feed.queries';

/** The filters of the address, with the ids of its tags, which it keeps by name. */
export function useChosenFilters(address: FeedAddress, isSignedIn: boolean): ChosenFilters {
  const { tagIds, hasUnknownTag } = useTagIdsByName(address.tagNames, isSignedIn);
  const bookTitle = useBookTitle(address.bookKey, isSignedIn);
  const params = tagIds ? toFilterParams(address, tagIds) : undefined;

  return { params, hasUnknownTag, bookTitle };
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

export type ChosenFilters = {
  /** The filters as the feeds take them, once every chosen tag's id is known. */
  params: FeedFilterParams | undefined;
  /** A chosen tag that no post can have, since the catalog has no tag of its name. */
  hasUnknownTag: boolean;
  /** The chosen book's title, once it's loaded. */
  bookTitle: string | undefined;
};
