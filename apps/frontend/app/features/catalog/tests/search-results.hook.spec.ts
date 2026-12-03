import { act, renderHook } from '@testing-library/react';
import { errAsync, ok, okAsync, ResultAsync, type Result } from 'neverthrow';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { useSearchResults } from '../search-results.hook';

const search = vi.fn<(query: string) => ResultAsync<string[], string>>();

beforeEach(() => {
  vi.useFakeTimers();
  search.mockImplementation((query) => okAsync([`${query} found`]));
});

afterEach(() => {
  vi.useRealTimers();
  search.mockReset();
});

function renderSearch(query: string) {
  return renderHook(({ text }) => useSearchResults(search, text), {
    initialProps: { text: query },
  });
}

async function waitMs(ms: number) {
  await act(() => vi.advanceTimersByTimeAsync(ms));
}

describe('useSearchResults', () => {
  test('searches for the trimmed query once it stays unchanged for 250 ms', async () => {
    const { result, rerender } = renderSearch('la');

    await waitMs(200);
    rerender({ text: ' law ' });
    await waitMs(249);
    expect(search).not.toHaveBeenCalled();

    await waitMs(1);
    expect(search).toHaveBeenCalledExactlyOnceWith('law');
    expect(result.current.results).toEqual(['law found']);
  });

  test('finds nothing, without searching, for a query under 2 characters once trimmed', async () => {
    const { result } = renderSearch(' l ');

    await waitMs(250);

    expect(search).not.toHaveBeenCalled();
    expect(result.current.results).toEqual([]);
  });

  test('clears the results when the query gets shorter than 2 characters', async () => {
    const { result, rerender } = renderSearch('law');
    await waitMs(250);

    rerender({ text: 'l' });

    expect(result.current.results).toEqual([]);
  });

  test('clears the results when the next search fails', async () => {
    const { result, rerender } = renderSearch('law');
    await waitMs(250);
    search.mockReturnValue(errAsync('network down'));

    rerender({ text: 'laws' });
    await waitMs(250);

    expect(result.current.results).toEqual([]);
  });

  test('is searching from the change of the query until its results arrive', async () => {
    let finishLaw!: (result: Result<string[], string>) => void;
    search.mockReturnValueOnce(new ResultAsync(new Promise((resolve) => (finishLaw = resolve))));
    const { result } = renderSearch('law');
    expect(result.current.isSearching).toBe(true);

    await waitMs(250);
    expect(result.current.isSearching).toBe(true);

    await act(async () => finishLaw(ok(['Law'])));
    expect(result.current).toEqual({ results: ['Law'], isSearching: false });
  });

  test('stops searching when the search fails', async () => {
    search.mockReturnValue(errAsync('network down'));
    const { result } = renderSearch('law');

    await waitMs(250);

    expect(result.current).toEqual({ results: [], isSearching: false });
  });

  test("isn't searching for a query under 2 characters", () => {
    const { result } = renderSearch('l');

    expect(result.current.isSearching).toBe(false);
  });

  test("drops the results of a query that arrive after the next query's", async () => {
    let finishLaw!: (result: Result<string[], string>) => void;
    search.mockReturnValueOnce(new ResultAsync(new Promise((resolve) => (finishLaw = resolve))));
    const { result, rerender } = renderSearch('law');
    await waitMs(250);

    rerender({ text: 'ethics' });
    await waitMs(250);
    await act(async () => finishLaw(ok(['Law'])));

    expect(result.current.results).toEqual(['ethics found']);
  });
});
