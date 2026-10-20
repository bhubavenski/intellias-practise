import { describe, expect, test } from 'vitest';
import { readFeedAddress, toSearchParams, type FeedAddress } from '../feed-address';

function readAddress(search: string): FeedAddress {
  return readFeedAddress(new URLSearchParams(search));
}

describe('readFeedAddress', () => {
  test('reads the tab and every filter', () => {
    const address = readAddress(
      'tab=trending&query=clean+code&tag=Testing&tag=Java&book=OL17618370W&area=frontend&period=month'
    );

    expect(address).toEqual({
      tab: 'trending',
      query: 'clean code',
      tagNames: ['Testing', 'Java'],
      bookKey: 'OL17618370W',
      area: 'frontend',
      period: 'month',
    });
  });

  test('opens For you without filters for an empty address', () => {
    expect(readAddress('')).toEqual({
      tab: 'following',
      query: '',
      tagNames: [],
      bookKey: undefined,
      area: undefined,
      period: undefined,
    });
  });

  test('leaves out a tab, a book, an area and a period that the feed has none of', () => {
    const address = readAddress('tab=popular&book=clean-code&area=cooking&period=decade');

    expect(address).toMatchObject({
      tab: 'following',
      bookKey: undefined,
      area: undefined,
      period: undefined,
    });
  });

  test('keeps one of the tag names that differ only in case and spaces, and drops empty ones', () => {
    const address = readAddress('tag=Clean+code&tag=clean++CODE&tag=+&tag=Java');

    expect(address.tagNames).toEqual(['Clean code', 'Java']);
  });
});

describe('toSearchParams', () => {
  test('writes back the address that it was read from', () => {
    const search =
      'tab=trending&query=clean+code&tag=Testing&tag=Java&book=OL17618370W&area=frontend&period=month';

    expect(toSearchParams(readAddress(search)).toString()).toBe(search);
  });

  test('leaves out For you and the filters that are not chosen', () => {
    expect(toSearchParams(readAddress('')).toString()).toBe('');
  });
});
