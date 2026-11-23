import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { callErrorMessage, SOMETHING_WENT_WRONG, unknownErrorMessage } from '~/api/error-messages';
import type { CallError } from '~/api/errors';
import type {
  Book,
  BookArea,
  ListUserPostsError,
  Post,
  PostType,
  RefreshError,
  Visibility,
} from '~/api/generated';
import { notify } from '~/components/notify';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { useAuth } from '~/features/auth/auth-provider';
import { useBookTitle } from '~/features/book/book-title.hook';
import { useTagIdsByName } from '~/features/catalog/tag-ids-by-name.hook';
import { withoutTagName, withTagName } from '~/features/catalog/tag-names';
import {
  hasProfilePostsFilters,
  readProfilePostsAddress,
  withProfilePostsAddress,
  type ProfilePostsAddress,
} from './profile-posts-address';
import { useProfilePostOptions } from './profile-post-options.hook';
import { fetchUserPosts, type WallFilterParams } from './profile-posts.data';

export type PostsState =
  | { status: 'loading' }
  | { status: 'loaded'; posts: Post[] }
  | { status: 'failed' };

const SESSION_ENDED = 'Your session has ended. Log out and log in again to see the posts.';

/**
 * The newest page of the user's posts that match the filters of the address, without the ones
 * deleted since, and the tags and the books to filter them by.
 */
export function useProfilePosts(userId: number) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const viewerId = user?.id;
  const isSignedIn = viewerId !== undefined;
  const address = readProfilePostsAddress(searchParams);
  const { tagIds, hasUnknownTag } = useTagIdsByName(address.tagNames, isSignedIn);
  const bookTitle = useBookTitle(address.bookKey, isSignedIn);
  const filters = tagIds && toWallFilters(address, tagIds);
  // No post has a tag that the catalog doesn't, so it has no options either.
  const optionFilters = hasUnknownTag ? undefined : filters;
  const { tagOptions, bookOptions, recountOptions } = useProfilePostOptions(
    userId,
    viewerId,
    optionFilters,
    address
  );
  // The filters are a new object on every render, so the effect compares them as text.
  const filtersKey = JSON.stringify(filters);
  const [postsState, setPostsState] = useState<PostsState>({ status: 'loading' });

  useEffect(loadPosts, [userId, filtersKey, hasUnknownTag]);

  return {
    address,
    bookTitle,
    tagOptions,
    bookOptions,
    isFiltered: hasProfilePostsFilters(address),
    postsState,
    leaveOut,
    addTag,
    removeTag,
    chooseBook,
    removeBook,
    chooseArea,
    chooseVisibility,
    chooseType,
    clearFilters,
  };

  function leaveOut(deleted: Post) {
    recountOptions();
    setPostsState((state) => {
      if (state.status !== 'loaded') return state;
      return { status: 'loaded', posts: state.posts.filter((post) => post.id !== deleted.id) };
    });
  }

  function loadPosts() {
    // No post has a tag that the catalog doesn't.
    if (hasUnknownTag) {
      setPostsState({ status: 'loaded', posts: [] });
      return;
    }

    setPostsState({ status: 'loading' });
    if (!filters) return;

    // Posts that arrive after the page moved on to other filters or another user are dropped.
    let isCurrent = true;
    withFreshAccessToken(() => fetchUserPosts(userId, filters)).match(
      (posts) => {
        if (isCurrent) setPostsState({ status: 'loaded', posts });
      },
      (error) => {
        if (!isCurrent) return;

        setPostsState({ status: 'failed' });
        notify.error(postsErrorMessage(error));
      }
    );

    return () => {
      isCurrent = false;
    };
  }

  function show(changes: Partial<ProfilePostsAddress>) {
    const params = withProfilePostsAddress(searchParams, { ...address, ...changes });
    setSearchParams(params, { preventScrollReset: true });
  }

  function addTag(name: string) {
    show({ tagNames: withTagName(address.tagNames, name) });
  }

  function removeTag(name: string) {
    show({ tagNames: withoutTagName(address.tagNames, name) });
  }

  function chooseBook(book: Book) {
    show({ bookKey: book.openLibraryKey });
  }

  function removeBook() {
    show({ bookKey: undefined });
  }

  function chooseArea(area: BookArea | undefined) {
    show({ area });
  }

  function chooseVisibility(visibility: Visibility | undefined) {
    show({ visibility });
  }

  function chooseType(type: PostType | undefined) {
    show({ type });
  }

  function clearFilters() {
    show({
      tagNames: [],
      bookKey: undefined,
      area: undefined,
      visibility: undefined,
      type: undefined,
    });
  }
}

function toWallFilters(address: ProfilePostsAddress, tagIds: number[]): WallFilterParams {
  const filters: WallFilterParams = {};
  if (tagIds.length > 0) filters.tagId = tagIds;
  if (address.bookKey) filters.bookKey = address.bookKey;
  if (address.area) filters.area = [address.area];
  if (address.visibility) filters.visibility = [address.visibility];
  if (address.type) filters.type = address.type;
  return filters;
}

function postsErrorMessage(error: ListUserPostsError | RefreshError | CallError): string {
  if ('type' in error) return callErrorMessage(error);

  switch (error.code) {
    case 'USER_NOT_FOUND':
      return 'This reader no longer exists.';
    case 'MISSING_ACCESS_TOKEN':
    case 'ACCESS_TOKEN_EXPIRED':
    case 'INVALID_ACCESS_TOKEN':
    case 'MISSING_REFRESH_TOKEN':
    case 'REFRESH_TOKEN_EXPIRED':
    case 'INVALID_REFRESH_TOKEN':
      return SESSION_ENDED;
    case 'INVALID_QUERY':
    case 'INVALID_BODY':
    case 'INVALID_JSON':
    case 'INTERNAL_ERROR':
      return SOMETHING_WENT_WRONG;
    default:
      return unknownErrorMessage(error);
  }
}
