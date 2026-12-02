import type { Kysely } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers } from '../../lib/repo/index.ts';
import type { CopiedBook } from './book.schemas.ts';

/** core-service's copy of catalog-service's books, which the posts point to. */
export function createBookRepo(db: Kysely<DB>) {
  const { run } = createRepoHelpers('book');

  return {
    /** Adds the books whose id is new, and updates the others. */
    saveCopies(books: CopiedBook[]) {
      return run(
        async () => {
          await db
            .insertInto('book')
            .values(books)
            .onConflict((conflict) =>
              conflict.column('id').doUpdateSet((eb) => ({
                openLibraryKey: eb.ref('excluded.openLibraryKey'),
                title: eb.ref('excluded.title'),
                authorNames: eb.ref('excluded.authorNames'),
                firstPublishYear: eb.ref('excluded.firstPublishYear'),
                coverId: eb.ref('excluded.coverId'),
                area: eb.ref('excluded.area'),
              }))
            )
            .execute();
        },
        { errorHandlers: {} }
      );
    },

    findIdByKey(openLibraryKey: string) {
      return run(
        async () => {
          const found = await db
            .selectFrom('book')
            .select('id')
            .where('openLibraryKey', '=', openLibraryKey)
            .executeTakeFirst();
          return found?.id;
        },
        { errorHandlers: {} }
      );
    },
  };
}
