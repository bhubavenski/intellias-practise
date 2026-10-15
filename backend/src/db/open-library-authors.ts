import { z } from 'zod';

/** An author as the seed file holds them: a row of the author table. */
export type SeedAuthor = { openLibraryKey: string; name: string; topWork: string | null };

const AUTHOR_PATH = '/authors/';

/** The part of a subject's page from Open Library's Subjects API that the seed reads. */
export const subjectPageSchema = z.object({
  works: z.array(
    z.object({
      title: z.string(),
      edition_count: z.number().int(),
      authors: z.array(
        z.object({
          // The author's path, such as /authors/OL2653686A, of which the seed keeps the key.
          key: z
            .string()
            .regex(/^\/authors\/OL\d+A$/)
            .transform((path) => path.slice(AUTHOR_PATH.length)),
          name: z.string(),
        })
      ),
    })
  ),
});

export type SubjectWork = z.output<typeof subjectPageSchema>['works'][number];

/**
 * Each author of the works once, with their name and the title of their work with the most
 * editions. They're sorted by key, so that a new run of the script changes only the lines of the
 * authors that changed.
 */
export function collectAuthors(works: SubjectWork[]): SeedAuthor[] {
  const found = new Map<string, { author: SeedAuthor; editions: number }>();

  for (const work of works) {
    for (const { key, name } of work.authors) {
      const cleanName = name.replace(/\s+/g, ' ').trim();
      const known = found.get(key);
      const hasMoreEditions = known === undefined || work.edition_count > known.editions;
      if (cleanName === '' || !hasMoreEditions) continue;

      const author = { openLibraryKey: key, name: cleanName, topWork: work.title };
      found.set(key, { author, editions: work.edition_count });
    }
  }

  return [...found.values()].map(({ author }) => author).sort(byKey);
}

function byKey(a: SeedAuthor, b: SeedAuthor): number {
  return a.openLibraryKey < b.openLibraryKey ? -1 : 1;
}
