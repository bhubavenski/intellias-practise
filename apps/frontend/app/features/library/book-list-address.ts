import type { BookArea } from '~/api/generated';
import { BOOK_AREA_NAMES } from '~/features/book/book-area-names';
import type { BookCountParams, BookListParams } from './library.data';

export const BOOKS_PER_PAGE = 20;

/** The selects under the search, each with the choices it offers besides "any". */
export const FILTERS = {
  rating: {
    label: 'Rating',
    anyLabel: 'Any rating',
    choices: {
      '3': { label: '3 stars and up', params: { overallMin: 3 } },
      '4': { label: '4 stars and up', params: { overallMin: 4 } },
      '4.5': { label: '4.5 stars and up', params: { overallMin: 4.5 } },
    },
  },
  difficulty: {
    label: 'Difficulty',
    anyLabel: 'Any difficulty',
    choices: {
      easy: { label: 'Easy', params: { difficultyMax: 2 } },
      medium: { label: 'Medium', params: { difficultyMin: 2, difficultyMax: 3.5 } },
      hard: { label: 'Hard', params: { difficultyMin: 3.5 } },
    },
  },
  practicalValue: {
    label: 'Practical value',
    anyLabel: 'Any practical value',
    choices: {
      high: { label: 'Directly usable', params: { applicabilityMin: 4 } },
    },
  },
  timeliness: {
    label: 'Timeliness',
    anyLabel: 'Any timeliness',
    choices: {
      current: { label: 'Up to date', params: { timelinessMin: 4 } },
    },
  },
  published: {
    label: 'Published',
    anyLabel: 'Any year',
    choices: {
      'since-2020': { label: 'Since 2020', params: { publishedFrom: 2020 } },
      'since-2015': { label: 'Since 2015', params: { publishedFrom: 2015 } },
      'since-2010': { label: 'Since 2010', params: { publishedFrom: 2010 } },
      'before-2000': { label: 'Before 2000', params: { publishedTo: 1999 } },
    },
  },
} satisfies Record<string, Filter>;

export const FILTER_NAMES = Object.keys(FILTERS) as FilterName[];

export const SORTS = {
  relevance: 'Best match',
  rating: 'Best rated',
  reviews: 'Most reviewed',
  newest: 'Newest',
  title: 'Title, A to Z',
} as const;

const EMPTY_ADDRESS: BookListAddress = {
  query: '',
  area: undefined,
  tagIds: [],
  sort: undefined,
  filters: {},
  page: 1,
};

/** The path of the list with these filters, e.g. for an area's card. */
export function bookListPath(changes: Partial<BookListAddress> = {}): string {
  const params = toSearchParams({ ...EMPTY_ADDRESS, ...changes }).toString();
  return params === '' ? '/books' : `/books?${params}`;
}

export function readBookListAddress(params: URLSearchParams): BookListAddress {
  const area = params.get('area');
  const sort = params.get('sort');
  const page = Number(params.get('page'));

  const filters: BookListAddress['filters'] = {};
  for (const name of FILTER_NAMES) {
    const choice = params.get(name);
    if (choice !== null && Object.hasOwn(FILTERS[name].choices, choice)) filters[name] = choice;
  }

  return {
    query: params.get('query') ?? '',
    area: area !== null && Object.hasOwn(BOOK_AREA_NAMES, area) ? (area as BookArea) : undefined,
    tagIds: params.getAll('tagId').map(Number).filter((id) => Number.isInteger(id) && id > 0),
    sort: sort !== null && Object.hasOwn(SORTS, sort) ? (sort as Sort) : undefined,
    filters,
    page: Number.isInteger(page) && page > 1 ? page : 1,
  };
}

export function toSearchParams(address: BookListAddress): URLSearchParams {
  const params = new URLSearchParams();
  if (address.query !== '') params.set('query', address.query);
  if (address.area) params.set('area', address.area);
  for (const tagId of address.tagIds) params.append('tagId', String(tagId));
  for (const [name, choice] of Object.entries(address.filters)) params.set(name, choice);
  if (address.sort) params.set('sort', address.sort);
  if (address.page > 1) params.set('page', String(address.page));
  return params;
}

/** The filters as `GET /books/counts` takes them; a query under 2 characters is left out. */
export function toCountParams(address: BookListAddress): BookCountParams {
  const params: BookCountParams = {};
  const query = address.query.trim();
  if (query.length >= 2) params.query = query;
  if (address.area) params.area = [address.area];
  if (address.tagIds.length > 0) params.tagId = address.tagIds;
  for (const name of FILTER_NAMES) {
    const choice = chosenFilter(address, name);
    if (choice) Object.assign(params, choice.params);
  }
  return params;
}

export function toListParams(address: BookListAddress): BookListParams {
  const params: BookListParams = {
    ...toCountParams(address),
    limit: BOOKS_PER_PAGE,
    offset: (address.page - 1) * BOOKS_PER_PAGE,
  };
  if (address.sort) params.sort = address.sort;
  return params;
}

function chosenFilter(address: BookListAddress, name: FilterName): FilterChoice | undefined {
  const choice = address.filters[name];
  const choices: Record<string, FilterChoice> = FILTERS[name].choices;
  return choice === undefined ? undefined : choices[choice];
}

export type FilterName = keyof typeof FILTERS;

export type Sort = keyof typeof SORTS;

/**
 * What the list at /books shows, as its address keeps it, so that it can be shared and gone back
 * to.
 */
export type BookListAddress = {
  query: string;
  area: BookArea | undefined;
  tagIds: number[];
  sort: Sort | undefined;
  /** The key of the chosen choice of each filter that has one. */
  filters: Partial<Record<FilterName, string>>;
  /** From 1. */
  page: number;
};

/** A filter of the list: a choice of a select, and the API's parameters it stands for. */
type FilterChoice = { label: string; params: BookCountParams };

type Filter = { label: string; anyLabel: string; choices: Record<string, FilterChoice> };
