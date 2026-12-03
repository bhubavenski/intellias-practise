import type { BookArea } from '~/api/generated';
import { BOOK_AREA_NAMES } from '~/features/book/book-area-names';
import { includesTagName } from '~/features/catalog/tag-names';

const BOOK_KEY = /^OL\d+W$/;

export function readPostMatchAddress(params: URLSearchParams): PostMatchAddress {
  const bookKey = params.get('book');
  const area = params.get('area');
  const tagNames: string[] = [];
  for (const name of params.getAll('tag')) {
    if (name.trim() !== '' && !includesTagName(tagNames, name)) tagNames.push(name);
  }

  return {
    tagNames,
    bookKey: bookKey !== null && BOOK_KEY.test(bookKey) ? bookKey : undefined,
    area: area !== null && Object.hasOwn(BOOK_AREA_NAMES, area) ? (area as BookArea) : undefined,
  };
}

/** Replaces the filters of `params` with the address's, and keeps its other entries. */
export function setPostMatchAddress(params: URLSearchParams, address: PostMatchAddress): void {
  params.delete('tag');
  params.delete('book');
  params.delete('area');
  for (const name of address.tagNames) params.append('tag', name);
  if (address.bookKey) params.set('book', address.bookKey);
  if (address.area) params.set('area', address.area);
}

export function hasPostMatchFilters(address: PostMatchAddress): boolean {
  return hasChosenTagsOrBook(address) || address.area !== undefined;
}

/** Whether the address has the filters that show as pills under the filter bar. */
export function hasChosenTagsOrBook(address: PostMatchAddress): boolean {
  return address.tagNames.length > 0 || address.bookKey !== undefined;
}

/** The filters of posts by their tags, book and area, as an address keeps them. */
export type PostMatchAddress = {
  /** The tags by name, which the address can show, unlike their ids. */
  tagNames: string[];
  bookKey: string | undefined;
  area: BookArea | undefined;
};
