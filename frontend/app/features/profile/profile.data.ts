import type { ResultAsync } from 'neverthrow';
import { send, toResult } from '~/api/client';
import type { CallError } from '~/api/errors';
import {
  deleteAccount,
  getProfile,
  replaceSocialLinks,
  type DeleteAccountError,
  type GetProfileError,
  type Profile,
  type ReplaceSocialLinksError,
  type SocialLinks,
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

export function saveSocialLinks(
  links: SocialLinks
): ResultAsync<SocialLinks, ReplaceSocialLinksError | CallError> {
  return send(replaceSocialLinks({ body: links }))
    .andThen(toResult)
    .map(({ socialLinks }) => socialLinks);
}
