import type { ListedBook } from './book.repo.ts';
import { toBook, type BookListItem } from './book.schemas.ts';

export function toBookListItem(listed: ListedBook): BookListItem {
  const { id: _id, overallAverage, reviewCount, ...book } = listed;
  return { ...toBook(book), rating: { average: overallAverage, count: reviewCount } };
}
