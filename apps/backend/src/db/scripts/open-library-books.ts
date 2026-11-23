import { z } from 'zod';
import type { BookArea } from '../../features/book/book-area.ts';
import type { CatalogBook } from '../../features/book/book.schemas.ts';

/** A book as the seed file holds it: a row of the book table, and the names of its tags. */
export type SeedBook = CatalogBook & { tagNames: string[] };

/** A tag of the catalog, and the Open Library search that finds its books. */
export type Topic = { tagName: string; area: BookArea; query: string };

const WORK_PATH = /^\/works\/(OL\d+W)$/;

/**
 * The part of a page of Open Library's Search API that the seed reads. A search may also answer
 * documents of other kinds than works, which are left out.
 */
export const searchPageSchema = z.object({
  docs: z
    .array(
      z.object({
        key: z.string(),
        title: z.string(),
        author_name: z.array(z.string()).default([]),
        first_publish_year: z.number().int().optional(),
        cover_i: z.number().int().optional(),
        readinglog_count: z.number().int().default(0),
      })
    )
    .transform((docs) => docs.flatMap(toWork)),
});

export type SearchWork = z.output<typeof searchPageSchema>['docs'][number];

/** A topic's works, the most read first. */
export type TopicWorks = { topic: Topic; works: SearchWork[] };

export type CollectOptions = {
  /** Readers of a work on Open Library, below which it's left out. */
  minReaders: number;
  /** Works that a search finds but that aren't about programming. */
  excludedKeys: ReadonlySet<string>;
};

/** A topic that found a work, and the work's place in its results. */
type Finding = { topic: Topic; rank: number };

/**
 * Each work once, with the tags of every topic that found it. Its area is the one that most of
 * those topics are in, so that a book on Kali Linux, found by Linux, Security and Ethical hacking,
 * is a security book; between areas with as many topics, the one where the work ranks highest. The
 * books are sorted by key, so that a new run of the script changes only the lines of the books
 * that changed.
 */
export function collectBooks(found: TopicWorks[], options: CollectOptions): SeedBook[] {
  const works = new Map<string, { work: SearchWork; findings: Finding[] }>();

  for (const { topic, works: topicWorks } of found) {
    topicWorks.forEach((work, rank) => {
      if (work.readinglog_count < options.minReaders || options.excludedKeys.has(work.key)) return;

      const known = works.get(work.key) ?? { work, findings: [] };
      known.findings.push({ topic, rank });
      works.set(work.key, known);
    });
  }

  return [...works.values()].map(({ work, findings }) => toSeedBook(work, findings)).sort(byKey);
}

function toSeedBook(work: SearchWork, findings: Finding[]): SeedBook {
  const tagNames = [...new Set(findings.map(({ topic }) => topic.tagName))].sort();
  return {
    openLibraryKey: work.key,
    title: work.title.replace(/\s+/g, ' ').trim(),
    authorNames: work.author_name,
    firstPublishYear: work.first_publish_year ?? null,
    coverId: work.cover_i ?? null,
    area: areaOfMostTopics(findings),
    tagNames,
  };
}

function areaOfMostTopics(findings: Finding[]): BookArea {
  const byArea = new Map<BookArea, { count: number; bestRank: number }>();
  for (const { topic, rank } of findings) {
    const known = byArea.get(topic.area) ?? { count: 0, bestRank: rank };
    byArea.set(topic.area, { count: known.count + 1, bestRank: Math.min(known.bestRank, rank) });
  }

  const [mostFound] = [...byArea].sort(
    ([, a], [, b]) => b.count - a.count || a.bestRank - b.bestRank
  );
  if (mostFound === undefined) {
    throw new Error('A work is collected only with a topic that found it');
  }
  return mostFound[0];
}

/** A work's path, such as /works/OL17618370W, gives its key. */
function toWork<T extends { key: string }>(doc: T): T[] {
  const key = WORK_PATH.exec(doc.key)?.[1];
  return key === undefined ? [] : [{ ...doc, key }];
}

function byKey(a: SeedBook, b: SeedBook): number {
  return a.openLibraryKey < b.openLibraryKey ? -1 : 1;
}
