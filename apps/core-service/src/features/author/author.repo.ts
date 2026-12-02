import type { Kysely } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers } from '../../lib/repo/index.ts';
import type { Author } from './author.schemas.ts';

/** core-service's copy of catalog-service's authors, which the users follow. */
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
  };
}
