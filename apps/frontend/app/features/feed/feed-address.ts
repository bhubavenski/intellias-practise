import type { FeedPeriod } from '~/api/generated';
import {
  hasPostMatchFilters,
  readPostMatchAddress,
  setPostMatchAddress,
  type PostMatchAddress,
} from '~/features/post-filters/post-match-address';

export const FEED_TABS = {
  following: 'For you',
  trending: 'Trending',
} as const;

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

export function readFeedAddress(params: URLSearchParams): FeedAddress {
  const tab = params.get('tab');
  const period = params.get('period');

  return {
    tab: tab !== null && Object.hasOwn(FEED_TABS, tab) ? (tab as FeedTab) : 'following',
    query: params.get('query') ?? '',
    ...readPostMatchAddress(params),
    period:
      period !== null && Object.hasOwn(FEED_PERIODS, period) ? (period as FeedPeriod) : undefined,
  };
}

export function toSearchParams(address: FeedAddress): URLSearchParams {
  const params = new URLSearchParams();
  if (address.tab !== 'following') params.set('tab', address.tab);
  if (address.query !== '') params.set('query', address.query);
  setPostMatchAddress(params, address);
  if (address.period) params.set('period', address.period);
  return params;
}

export function hasFilters(address: FeedAddress): boolean {
  return address.query !== '' || hasPostMatchFilters(address) || address.period !== undefined;
}

export type FeedTab = keyof typeof FEED_TABS;

/** What /feed shows, as its address keeps it, so that it can be shared and gone back to. */
export type FeedAddress = PostMatchAddress & {
  tab: FeedTab;
  query: string;
  period: FeedPeriod | undefined;
};
