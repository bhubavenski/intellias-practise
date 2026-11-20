import { QueryClient } from '@tanstack/react-query';
import type { ResultAsync } from 'neverthrow';

/** Failures are the API's answers, not glitches, so a failed query isn't retried. */
export function createQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: false } } });
}

/** TanStack Query takes a promise that rejects on failure, so a failed Result is thrown as is. */
export function unwrapOrThrow<T, E>(result: ResultAsync<T, E>): Promise<T> {
  return result.match(
    (value) => value,
    (error) => {
      throw error;
    }
  );
}
