import type { ResultAsync } from 'neverthrow';
import { send, toResult } from '~/api/client';
import type { CallError } from '~/api/errors';
import { searchTags, type SearchTagsError, type Tag } from '~/api/generated';

export function findTags(query: string): ResultAsync<Tag[], SearchTagsError | CallError> {
  return send(searchTags({ query: { query } }))
    .andThen(toResult)
    .map(({ tags }) => tags);
}
