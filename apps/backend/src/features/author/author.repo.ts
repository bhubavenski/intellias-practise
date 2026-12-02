import { escapeLike } from '@library-community/service-lib';
import { sql, type Kysely } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers } from '../../lib/repo/index.ts';
import type { Author } from './author.schemas.ts';

export function createAuthorRepo(db: Kysely<DB>) {
  const { run } = createRepoHelpers('author');

  return {
    /** Adds the authors whose id is new, and updates the others. */
    saveCopies(authors: Author[]) {
      return run(
        async () => {
          await db
            .insertInto('author')
            .values(authors)
            .onConflict((conflict) =>
              conflict.column('id').doUpdateSet((eb) => ({
                name: eb.ref('excluded.name'),
                openLibraryKey: eb.ref('excluded.openLibraryKey'),
                topWork: eb.ref('excluded.topWork'),
              }))
            )
            .execute();
        },
        { errorHandlers: {} }
      );
    },

    /**
     * `query` is trimmed, lowercased and has its runs of whitespace collapsed. An author matches
     * when their name contains the query in any case, or when pg_trgm finds the query close to a
     * part of the name (`<%`).
     */
    search(query: string, limit: number) {
      const contains = `%${escapeLike(query)}%`;
      const startsWith = `${escapeLike(query)}%`;

      return run(
        () =>
          db
            .selectFrom('author')
            .select(['id', 'name', 'openLibraryKey', 'topWork'])
            .where((eb) =>
              eb.or([eb('name', 'ilike', contains), sql<boolean>`${query} <% author.name`])
            )
            .orderBy(sql`lower(author.name) = ${query}`, 'desc')
            .orderBy(sql`lower(author.name) like ${startsWith}`, 'desc')
            .orderBy(sql`word_similarity(${query}, author.name)`, 'desc')
            .orderBy('name')
            .orderBy('id')
            .limit(limit)
            .execute(),
        { errorHandlers: {} }
      );
    },

    findByKey(openLibraryKey: string) {
      return run(
        () =>
          db
            .selectFrom('author')
            .select(['id', 'name', 'openLibraryKey', 'topWork'])
            .where('openLibraryKey', '=', openLibraryKey)
            .executeTakeFirst(),
        { errorHandlers: {} }
      );
    },
  };
}
