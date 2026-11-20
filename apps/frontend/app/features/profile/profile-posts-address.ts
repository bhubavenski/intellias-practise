import type { PostType, Visibility } from '~/api/generated';
import {
  hasPostMatchFilters,
  readPostMatchAddress,
  setPostMatchAddress,
  type PostMatchAddress,
} from '~/features/post-filters/post-match-address';
import { VISIBILITY_OPTIONS } from '~/features/post/visibility-options';

export const POST_TYPE_NAMES: Record<PostType, string> = {
  original: 'Own posts',
  repost: 'Reposts',
};

/** The filters of a profile's posts, as the address keeps them next to the open tab. */
export type ProfilePostsAddress = PostMatchAddress & {
  visibility: Visibility | undefined;
  type: PostType | undefined;
};

export function readProfilePostsAddress(params: URLSearchParams): ProfilePostsAddress {
  const visibility = params.get('visibility');
  const type = params.get('type');

  return {
    ...readPostMatchAddress(params),
    visibility: VISIBILITY_OPTIONS.find((option) => option.value === visibility)?.value,
    type: type !== null && Object.hasOwn(POST_TYPE_NAMES, type) ? (type as PostType) : undefined,
  };
}

/** The params with the address's filters in place of their own, and their other entries kept. */
export function withProfilePostsAddress(
  params: URLSearchParams,
  address: ProfilePostsAddress
): URLSearchParams {
  const next = new URLSearchParams(params);
  setPostMatchAddress(next, address);
  next.delete('visibility');
  next.delete('type');
  if (address.visibility) next.set('visibility', address.visibility);
  if (address.type) next.set('type', address.type);
  return next;
}

export function hasProfilePostsFilters(address: ProfilePostsAddress): boolean {
  return (
    hasPostMatchFilters(address) || address.visibility !== undefined || address.type !== undefined
  );
}
