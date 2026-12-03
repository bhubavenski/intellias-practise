import type { ResultAsync } from 'neverthrow';
import { send, toResult } from '~/api/client';
import type { CallError } from '~/api/errors';
import {
  getAuthor,
  searchAuthors,
  searchBooks,
  searchTags,
  type Author,
  type Book,
  type GetAuthorError,
  type SearchAuthorsError,
  type SearchBooksError,
  type SearchTagsError,
  type Tag,
} from '~/api/generated';

export function findTags(query: string): ResultAsync<Tag[], SearchTagsError | CallError> {
  return send(searchTags({ query: { query } }))
    .andThen(toResult)
    .map(({ tags }) => tags);
}

export function findBooks(query: string): ResultAsync<Book[], SearchBooksError | CallError> {
  return send(searchBooks({ query: { query } }))
    .andThen(toResult)
    .map(({ books }) => books);
}

export function findAuthors(query: string): ResultAsync<Author[], SearchAuthorsError | CallError> {
  return send(searchAuthors({ query: { query } }))
    .andThen(toResult)
    .map(({ authors }) => authors);
}

export function fetchAuthor(
  openLibraryKey: string
): ResultAsync<Author, GetAuthorError | CallError> {
  return send(getAuthor({ path: { openLibraryKey } }))
    .andThen(toResult)
    .map(({ author }) => author);
}
