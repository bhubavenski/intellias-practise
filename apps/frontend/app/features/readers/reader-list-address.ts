import { includesTagName } from '~/features/catalog/tag-names';

const AUTHOR_KEY = /^OL\d+A$/;

export function readReaderListAddress(params: URLSearchParams): ReaderListAddress {
  const tagNames: string[] = [];
  for (const name of params.getAll('tag')) {
    if (name.trim() !== '' && !includesTagName(tagNames, name)) tagNames.push(name);
  }
  const authorKeys = params.getAll('author').filter((key) => AUTHOR_KEY.test(key));

  return { query: params.get('query') ?? '', tagNames, authorKeys: [...new Set(authorKeys)] };
}

export function toSearchParams(address: ReaderListAddress): URLSearchParams {
  const params = new URLSearchParams();
  if (address.query !== '') params.set('query', address.query);
  for (const name of address.tagNames) params.append('tag', name);
  for (const key of address.authorKeys) params.append('author', key);
  return params;
}

/** The interests and the authors split the readers into exact and partial matches. */
export function hasInterestsOrAuthors(address: ReaderListAddress): boolean {
  return address.tagNames.length > 0 || address.authorKeys.length > 0;
}

export function hasFilters(address: ReaderListAddress): boolean {
  return address.query !== '' || hasInterestsOrAuthors(address);
}

/** What /users shows, as its address keeps it, so that it can be shared and gone back to. */
export type ReaderListAddress = {
  query: string;
  /** The interests by name, which the address can show, unlike their ids. */
  tagNames: string[];
  /** The authors by their Open Library key. */
  authorKeys: string[];
};
