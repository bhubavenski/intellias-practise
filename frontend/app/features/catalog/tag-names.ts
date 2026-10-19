import type { ResultAsync } from 'neverthrow';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { findTags } from './catalog.data';

export const TAG_NAME_MAX_LENGTH = 50;

/** The names of the tags that `findTags` finds, with a fresh access token. */
export function searchTagNames(query: string): ResultAsync<string[], unknown> {
  return withFreshAccessToken(() => findTags(query)).map((tags) => tags.map((tag) => tag.name));
}

/** A name as the API stores a tag's: trimmed, with its runs of whitespace collapsed. */
export function cleanTagName(name: string): string {
  return name.replace(/\s+/g, ' ').trim();
}

/** Names that are equal once normalized are one tag. */
export function normalizeTagName(name: string): string {
  return cleanTagName(name).toLowerCase();
}

export function includesTagName(list: string[], name: string): boolean {
  const normalized = normalizeTagName(name);
  return list.some((listed) => normalizeTagName(listed) === normalized);
}
