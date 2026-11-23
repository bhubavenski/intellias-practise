import type { ResultAsync } from 'neverthrow';
import { send, toResult } from '~/api/client';
import type { CallError } from '~/api/errors';
import {
  deleteAccount,
  followUser,
  getProfile,
  listFollowing,
  replaceAvatar,
  replaceBio,
  replaceCover,
  replaceInterests,
  replaceSocialLinks,
  unfollowUser,
  type DeleteAccountError,
  type FollowedUser,
  type FollowUserError,
  type GetProfileError,
  type ListFollowingError,
  type Image,
  type Profile,
  type ReplaceAvatarError,
  type ReplaceBioError,
  type ReplaceCoverError,
  type ReplaceInterestsError,
  type ReplaceSocialLinksError,
  type SocialLinks,
  type Tag,
  type UnfollowUserError,
} from '~/api/generated';

export function deleteUserAccount(
  password: string
): ResultAsync<void, DeleteAccountError | CallError> {
  return send(deleteAccount({ body: { password } })).andThen(toResult);
}

export function fetchProfile(userId: number): ResultAsync<Profile, GetProfileError | CallError> {
  return send(getProfile({ path: { id: userId } }))
    .andThen(toResult)
    .map(({ profile }) => profile);
}

export function fetchFollowing(
  offset: number
): ResultAsync<FollowedUserPage, ListFollowingError | CallError> {
  return send(listFollowing({ query: { offset } })).andThen(toResult);
}

export function setUserFollowed(
  userId: number,
  isFollowed: boolean
): ResultAsync<void, FollowUserError | UnfollowUserError | CallError> {
  const call = isFollowed ? followUser : unfollowUser;

  return send(call({ path: { id: userId } })).andThen(toResult);
}

export function saveBio(bio: string): ResultAsync<string, ReplaceBioError | CallError> {
  return send(replaceBio({ body: { bio } }))
    .andThen(toResult)
    .map((saved) => saved.bio);
}

export function saveInterests(
  names: string[]
): ResultAsync<Tag[], ReplaceInterestsError | CallError> {
  return send(replaceInterests({ body: { interests: names } }))
    .andThen(toResult)
    .map(({ interests }) => interests);
}

export function saveSocialLinks(
  links: SocialLinks
): ResultAsync<SocialLinks, ReplaceSocialLinksError | CallError> {
  return send(replaceSocialLinks({ body: links }))
    .andThen(toResult)
    .map(({ socialLinks }) => socialLinks);
}

/** `null` removes the image. */
export function saveProfileImage(
  slot: ProfileImageSlot,
  imageId: string | null
): ResultAsync<Image | null, ReplaceAvatarError | ReplaceCoverError | CallError> {
  const body = { imageId };
  if (slot === 'avatar') {
    return send(replaceAvatar({ body }))
      .andThen(toResult)
      .map(({ avatar }) => avatar);
  }

  return send(replaceCover({ body }))
    .andThen(toResult)
    .map(({ cover }) => cover);
}

export type FollowedUserPage = { users: FollowedUser[]; nextOffset: number | null };

export type ProfileImageSlot = Extract<keyof Profile, 'avatar' | 'cover'>;
