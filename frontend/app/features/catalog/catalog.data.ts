import type { ResultAsync } from 'neverthrow';
import { send, toResult } from '~/api/client';
import type { CallError } from '~/api/errors';
import {
  searchBooks,
  searchTags,
  type Book,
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
