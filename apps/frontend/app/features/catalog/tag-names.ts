import type { ResultAsync } from 'neverthrow';
import { findTags } from './catalog.data';

export const TAG_NAME_MAX_LENGTH = 50;

/** The names of the tags that `findTags` finds. */
export function searchTagNames(query: string): ResultAsync<string[], unknown> {
  return findTags(query).map((tags) => tags.map((tag) => tag.name));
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

/** The list with the name added, unless it already has a name of the same tag. */
export function withTagName(list: string[], name: string): string[] {
  return includesTagName(list, name) ? list : [...list, name];
}

/** The list without the names of the same tag as `name`. */
export function withoutTagName(list: string[], name: string): string[] {
  const normalized = normalizeTagName(name);
  return list.filter((listed) => normalizeTagName(listed) !== normalized);
}
