import type { ResultAsync } from 'neverthrow';
import { useEffect, useState } from 'react';

const SEARCH_DELAY_MS = 250;
const MIN_QUERY_LENGTH = 2;

export type SearchResults<T> = { results: T[]; isSearching: boolean };

/**
 * What `search` finds for the trimmed `query`, once the user stops typing for 250 ms, and whether
 * a search is on its way meanwhile. A query under 2 characters finds nothing, and so does a failed
 * search. The results of an older query that arrive after a newer one's are dropped.
 */
export function useSearchResults<T>(
  search: (query: string) => ResultAsync<T[], unknown>,
  query: string
): SearchResults<T> {
  const [results, setResults] = useState<T[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const trimmedQuery = query.trim();

  useEffect(searchAfterPause, [search, trimmedQuery]);

  return { results, isSearching };

  function searchAfterPause() {
    if (trimmedQuery.length < MIN_QUERY_LENGTH) {
      setResults([]);
      setIsSearching(false);
      return;
    }

    let isCurrent = true;
    setIsSearching(true);
    const timer = setTimeout(() => {
      search(trimmedQuery).match(
        (found) => showResults(found),
        () => showResults([])
      );
    }, SEARCH_DELAY_MS);

    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };

    function showResults(found: T[]) {
      if (!isCurrent) return;

      setResults(found);
      setIsSearching(false);
    }
  }
}
