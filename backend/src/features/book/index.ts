export { bookReviewRepo } from './book-review.repo.ts';
export { bookRepo } from './book.repo.ts';
export {
  bookAreaSchema,
  bookKeySchema,
  toBook,
  type Book,
  type BookArea,
  type CatalogBook,
} from './book.schemas.ts';
export { createBookService, type BookService, type UnknownBook } from './book.service.ts';
