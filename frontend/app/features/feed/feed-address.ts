import type { BookArea, FeedPeriod } from '~/api/generated';
import { BOOK_AREA_NAMES } from '~/features/book/book-area-names';
import { includesTagName } from '~/features/catalog/tag-names';

export const FEED_TABS = {
  following: 'For you',
  trending: 'Trending',
} as const;

export type FeedTab = keyof typeof FEED_TABS;

export const FEED_PERIODS: Record<FeedPeriod, string> = {
  day: 'Past day',
  week: 'Past week',
  month: 'Past month',
  year: 'Past year',
  all: 'All time',
};

/** The period that the API takes when the address names none, which differs by tab. */
export const DEFAULT_PERIODS: Record<FeedTab, FeedPeriod> = {
  following: 'all',
  trending: 'week',
};

/** What /feed shows, as its address keeps it, so that it can be shared and gone back to. */
export type FeedAddress = {
  tab: FeedTab;
  query: string;
  /** The tags by name, which the address can show, unlike their ids. */
  tagNames: string[];
  bookKey: string | undefined;
  area: BookArea | undefined;
  period: FeedPeriod | undefined;
};

const BOOK_KEY = /^OL\d+W$/;

export function readFeedAddress(params: URLSearchParams): FeedAddress {
  const tab = params.get('tab');
  const bookKey = params.get('book');
  const area = params.get('area');
  const period = params.get('period');
  const tagNames: string[] = [];
  for (const name of params.getAll('tag')) {
    if (name.trim() !== '' && !includesTagName(tagNames, name)) tagNames.push(name);
  }

  return {
    tab: tab !== null && Object.hasOwn(FEED_TABS, tab) ? (tab as FeedTab) : 'following',
    query: params.get('query') ?? '',
    tagNames,
    bookKey: bookKey !== null && BOOK_KEY.test(bookKey) ? bookKey : undefined,
    area: area !== null && Object.hasOwn(BOOK_AREA_NAMES, area) ? (area as BookArea) : undefined,
    period:
      period !== null && Object.hasOwn(FEED_PERIODS, period) ? (period as FeedPeriod) : undefined,
  };
}

export function toSearchParams(address: FeedAddress): URLSearchParams {
  const params = new URLSearchParams();
  if (address.tab !== 'following') params.set('tab', address.tab);
  if (address.query !== '') params.set('query', address.query);
  for (const name of address.tagNames) params.append('tag', name);
  if (address.bookKey) params.set('book', address.bookKey);
  if (address.area) params.set('area', address.area);
  if (address.period) params.set('period', address.period);
  return params;
}

export function hasFilters(address: FeedAddress): boolean {
  return (
    address.query !== '' ||
    address.tagNames.length > 0 ||
    address.bookKey !== undefined ||
    address.area !== undefined ||
    address.period !== undefined
  );
}
