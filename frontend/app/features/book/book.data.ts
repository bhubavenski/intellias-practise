import type { ResultAsync } from 'neverthrow';
import { send, toResult } from '~/api/client';
import type { CallError } from '~/api/errors';
import { getBook, type BookDetails, type GetBookError } from '~/api/generated';

export function fetchBook(
  openLibraryKey: string
): ResultAsync<BookDetails, GetBookError | CallError> {
  return send(getBook({ path: { openLibraryKey } }))
    .andThen(toResult)
    .map(({ book }) => book);
}
