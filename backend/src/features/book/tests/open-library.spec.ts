import { beforeEach, describe, expect, test, vi, type Mock } from 'vitest';
import { createOpenLibrary, toSolrQuery, type OpenLibrary } from '../open-library.ts';

const cleanCodeDoc = {
  key: '/works/OL17618370W',
  title: 'Clean Code',
  author_name: ['Robert C. Martin'],
  first_publish_year: 2008,
  cover_i: 8065615,
};

let fetchFn: Mock<typeof fetch>;
let openLibrary: OpenLibrary;

beforeEach(() => {
  fetchFn = vi.fn(async () => Response.json({ docs: [cleanCodeDoc] }));
  openLibrary = createOpenLibrary(fetchFn);
});

/** The URL of the request that Open Library got. */
function requestedUrl(): URL {
  return new URL(String(fetchFn.mock.calls[0]?.[0]));
}

describe('toSolrQuery', () => {
  test.each([
    { query: 'clean cod', solr: 'clean cod*', why: 'matches the start of the last word' },
    {
      query: 'domain-driven desi',
      solr: 'domain driven desi*',
      why: 'turns punctuation into spaces',
    },
    { query: 'title:hack', solr: 'title hack*', why: 'keeps a user from writing a field' },
    { query: 'C++ primer', solr: 'c primer*', why: 'lowercases, so that AND and OR stay words' },
    { query: 'война и ми', solr: 'война и ми*', why: 'keeps letters of other scripts' },
    {
      query: 'refactoring a',
      solr: 'refactoring a',
      why: 'leaves a last word of one letter whole',
    },
    { query: '++ --', solr: '', why: 'is empty without letters or digits' },
  ])('$why: "$query" becomes "$solr"', ({ query, solr }) => {
    expect(toSolrQuery(query)).toBe(solr);
  });
});

describe('searchBooks', () => {
  test("asks Open Library's search for the query's works, naming the app", async () => {
    await openLibrary.searchBooks('clean cod', 5);

    expect(requestedUrl().origin + requestedUrl().pathname).toBe(
      'https://openlibrary.org/search.json'
    );
    expect(Object.fromEntries(requestedUrl().searchParams)).toEqual({
      q: 'clean cod*',
      fields: 'key,title,author_name,first_publish_year,cover_i',
      limit: '5',
    });
    expect(fetchFn.mock.calls[0]?.[1]?.headers).toEqual({
      'User-Agent': 'LibraryCommunity/0.1 (book search)',
    });
  });

  test("returns each work with its key, title, authors, year and cover's id", async () => {
    const result = await openLibrary.searchBooks('clean cod', 5);

    expect(result._unsafeUnwrap()).toEqual([
      {
        openLibraryKey: 'OL17618370W',
        title: 'Clean Code',
        authorNames: ['Robert C. Martin'],
        firstPublishYear: 2008,
        coverId: 8065615,
      },
    ]);
  });

  test('gives a work without authors, a year or a cover empty values for them', async () => {
    fetchFn.mockImplementation(async () =>
      Response.json({ docs: [{ key: '/works/OL1W', title: 'Anonymous notes' }] })
    );

    const result = await openLibrary.searchBooks('anonymous', 5);

    expect(result._unsafeUnwrap()).toEqual([
      {
        openLibraryKey: 'OL1W',
        title: 'Anonymous notes',
        authorNames: [],
        firstPublishYear: null,
        coverId: null,
      },
    ]);
  });

  test('finds nothing for a query without letters or digits, without a request', async () => {
    const result = await openLibrary.searchBooks('++', 5);

    expect(result._unsafeUnwrap()).toEqual([]);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  test.each([
    { answer: async () => new Response('Service Unavailable', { status: 503 }), what: 'a 503' },
    { answer: async () => Response.json({ results: [] }), what: 'an answer of another shape' },
    {
      answer: async (): Promise<Response> => {
        throw new TypeError('fetch failed');
      },
      what: 'a lost connection',
    },
  ])('returns OPEN_LIBRARY_UNAVAILABLE for $what', async ({ answer }) => {
    fetchFn.mockImplementation(answer);

    const result = await openLibrary.searchBooks('clean cod', 5);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'OPEN_LIBRARY_UNAVAILABLE' });
  });

  test('gives up on a search that takes over 3 seconds', async () => {
    fetchFn.mockImplementation((_url, init) => {
      expect(init?.signal).toBeInstanceOf(AbortSignal);
      return Promise.reject(new DOMException('The operation timed out.', 'TimeoutError'));
    });

    const result = await openLibrary.searchBooks('clean cod', 5);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'OPEN_LIBRARY_UNAVAILABLE' });
  });
});

describe('findBook', () => {
  test('asks for the work by its key, and returns it', async () => {
    const result = await openLibrary.findBook('OL17618370W');

    expect(requestedUrl().searchParams.get('q')).toBe('key:/works/OL17618370W');
    expect(result._unsafeUnwrap()).toMatchObject({
      openLibraryKey: 'OL17618370W',
      title: 'Clean Code',
    });
  });

  test('returns undefined for a key that Open Library has no work for', async () => {
    fetchFn.mockImplementation(async () => Response.json({ docs: [] }));

    expect((await openLibrary.findBook('OL1W'))._unsafeUnwrap()).toBeUndefined();
  });
});
