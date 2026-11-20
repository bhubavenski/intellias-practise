import type { BookArea, BookListItem } from '~/api/generated';

let keyCount = 0;

/** A book of a list with a key of its own, in the area. */
export function makeListedBook(title: string, area: BookArea = 'architecture'): BookListItem {
  keyCount += 1;
  return {
    openLibraryKey: `OL${keyCount}W`,
    title,
    authorNames: ['Robert C. Martin'],
    firstPublishYear: 2008,
    coverUrl: null,
    area,
    rating: { average: 4.5, count: 2 },
  };
}
