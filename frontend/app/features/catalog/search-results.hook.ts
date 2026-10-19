import type { ResultAsync } from 'neverthrow';
import { useEffect, useState } from 'react';

const SEARCH_DELAY_MS = 250;
const MIN_QUERY_LENGTH = 2;

/**
 * What `search` finds for the trimmed `query`, once the user stops typing for 250 ms. A query
 * under 2 characters finds nothing, and so does a failed search. The results of an older query
 * that arrive after a newer one's are dropped.
 */
export function useSearchResults<T>(
  search: (query: string) => ResultAsync<T[], unknown>,
  query: string
): T[] {
  const [results, setResults] = useState<T[]>([]);
  const trimmedQuery = query.trim();

  useEffect(searchAfterPause, [search, trimmedQuery]);

  return results;

  function searchAfterPause() {
    if (trimmedQuery.length < MIN_QUERY_LENGTH) {
      setResults([]);
      return;
    }

    let isCurrent = true;
    const timer = setTimeout(() => {
      search(trimmedQuery).match(
        (found) => {
          if (isCurrent) setResults(found);
        },
        () => {
          if (isCurrent) setResults([]);
        }
      );
    }, SEARCH_DELAY_MS);

    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }
}
