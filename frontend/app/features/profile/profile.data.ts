import type { ResultAsync } from 'neverthrow';
import { send, toResult } from '~/api/client';
import type { CallError } from '~/api/errors';
import {
  deleteAccount,
  getProfile,
  replaceInterests,
  replaceSocialLinks,
  type DeleteAccountError,
  type GetProfileError,
  type Profile,
  type ReplaceInterestsError,
  type ReplaceSocialLinksError,
  type SocialLinks,
  type Tag,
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
