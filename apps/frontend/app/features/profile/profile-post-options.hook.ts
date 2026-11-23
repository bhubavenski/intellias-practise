import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CountUserPostsResponse } from '~/api/generated';
import { unwrapOrThrow } from '~/api/query';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { includesTagName } from '~/features/catalog/tag-names';
import type { ProfilePostsAddress } from './profile-posts-address';
import { fetchUserPostCounts, type WallFilterParams } from './profile-posts.data';

/**
 * The tags and the books of the user's posts that match the filters, with how many posts each
 * would list, without the ones already chosen. No filters, e.g. while the tags' ids are looked up,
 * give no options.
 */
export function useProfilePostOptions(
  userId: number,
  viewerId: number | undefined,
  filters: WallFilterParams | undefined,
  address: ProfilePostsAddress
) {
  const queryClient = useQueryClient();
  const counts = useQuery({
    // The counts are of the posts the viewer may read, so the viewer is in the key.
    queryKey: [...countsKey(), filters],
    queryFn: filters
      ? () => unwrapOrThrow(withFreshAccessToken(() => fetchUserPostCounts(userId, filters)))
      : skipToken,
  });
  const tagOptions = (counts.data?.tags ?? []).filter(isUnchosenTag);
  const bookOptions = (counts.data?.books ?? []).filter(isUnchosenBook);

  return { tagOptions, bookOptions, recountOptions };

  function recountOptions() {
    void queryClient.invalidateQueries({ queryKey: countsKey() });
  }

  function countsKey() {
    return ['wall-counts', viewerId, userId];
  }

  function isUnchosenTag({ tag }: TagOption) {
    return !includesTagName(address.tagNames, tag.name);
  }

  function isUnchosenBook({ book }: BookOption) {
    return book.openLibraryKey !== address.bookKey;
  }
}

export type TagOption = CountUserPostsResponse['tags'][number];

export type BookOption = CountUserPostsResponse['books'][number];
