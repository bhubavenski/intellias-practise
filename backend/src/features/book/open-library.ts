import { err, ok, type Result } from 'neverthrow';
import { z } from 'zod';
import type { CatalogBook } from './book.schemas.ts';

export type OpenLibraryUnavailable = { type: 'OPEN_LIBRARY_UNAVAILABLE' };

/** Open Library's catalog of works, through its Search API. */
export type OpenLibrary = {
  /** `query` as searchQuerySchema leaves it. */
  searchBooks(query: string, limit: number): Promise<Result<CatalogBook[], OpenLibraryUnavailable>>;
  /** `undefined` when Open Library has no work with the key. */
  findBook(key: string): Promise<Result<CatalogBook | undefined, OpenLibraryUnavailable>>;
};

const SEARCH_URL = 'https://openlibrary.org/search.json';
const FIELDS = 'key,title,author_name,first_publish_year,cover_i';
/** Open Library asks clients to name themselves. */
const USER_AGENT = 'LibraryCommunity/0.1 (book search)';
/** A search that takes longer is answered without Open Library's books. */
const TIMEOUT_MS = 3000;

const WORK_PATH = '/works/';

const searchResponseSchema = z.object({
  docs: z.array(
    z.object({
      key: z
        .string()
        .regex(/^\/works\/OL\d+W$/)
        .transform((path) => path.slice(WORK_PATH.length)),
      title: z.string(),
      author_name: z.array(z.string()).default([]),
      first_publish_year: z.number().int().optional(),
      cover_i: z.number().int().optional(),
    })
  ),
});

const UNAVAILABLE: OpenLibraryUnavailable = { type: 'OPEN_LIBRARY_UNAVAILABLE' };

export function createOpenLibrary(fetchFn: typeof fetch = fetch): OpenLibrary {
  return {
    async searchBooks(query, limit) {
      const solrQuery = toSolrQuery(query);
      if (solrQuery === '') return ok([]);
      return search(solrQuery, limit);
    },

    async findBook(key) {
      const found = await search(`key:${WORK_PATH}${key}`, 1);
      return found.map((books) => books.at(0));
    },
  };

  /** Any failure to get an answer of the expected shape is Open Library being unavailable. */
  async function search(
    solrQuery: string,
    limit: number
  ): Promise<Result<CatalogBook[], OpenLibraryUnavailable>> {
    const url = new URL(SEARCH_URL);
    url.searchParams.set('q', solrQuery);
    url.searchParams.set('fields', FIELDS);
    url.searchParams.set('limit', String(limit));

    try {
      const response = await fetchFn(url, {
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok) return err(UNAVAILABLE);

      const parsed = searchResponseSchema.safeParse(await response.json());
      if (!parsed.success) return err(UNAVAILABLE);
      return ok(parsed.data.docs.map(toCatalogBook));
    } catch {
      return err(UNAVAILABLE);
    }
  }
}

/**
 * Open Library's search is Solr's: a word matches only whole, and punctuation is its syntax. So
 * anything but letters and digits becomes a space, which also keeps a user from writing a field
 * such as `title:`, and the last word gets a `*` to match the start of a longer one, as it may be
 * half typed. A last word of one letter would match too much to be worth it.
 */
export function toSolrQuery(query: string): string {
  const words = query
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(' ')
    .filter((word) => word !== '');

  const lastWord = words.pop();
  if (lastWord === undefined) return '';

  const typedPart = lastWord.length >= 2 ? `${lastWord}*` : lastWord;
  return [...words, typedPart].join(' ');
}

function toCatalogBook(doc: z.output<typeof searchResponseSchema>['docs'][number]): CatalogBook {
  return {
    openLibraryKey: doc.key,
    title: doc.title,
    authorNames: doc.author_name,
    firstPublishYear: doc.first_publish_year ?? null,
    coverId: doc.cover_i ?? null,
  };
}
