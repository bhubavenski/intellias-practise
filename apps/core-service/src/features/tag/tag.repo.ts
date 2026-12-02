import { escapeLike } from '@library-community/service-lib';
import { sql, type Kysely } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers } from '../../lib/repo/index.ts';
import type { Tag } from './tag.schemas.ts';

export function createTagRepo(db: Kysely<DB>) {
  const { run } = createRepoHelpers('tag');

  return {
    /**
     * Creates a tag for each name that matches none, and returns each name's tag, in the names'
     * order: a name that matches another one returns the same tag again. The names are matched in
     * SQL, by the same expression as the table's normalizedName.
     */
    findOrCreateByNames(names: string[]) {
      return run(
        async () => {
          if (names.length > 0) {
            await db
              .insertInto('tag')
              .values(names.map((name) => ({ name })))
              .onConflict((conflict) => conflict.column('normalizedName').doNothing())
              .execute();
          }

          const found = await sql<Tag>`
            select tag.id, tag.name
            from unnest(${names}::text[]) with ordinality as given(name, position)
            join tag
              on tag."normalizedName" = lower(btrim(regexp_replace(given.name, '\\s+', ' ', 'g')))
            order by given.position
          `.execute(db);
          return found.rows;
        },
        { errorHandlers: {} }
      );
    },

    /**
     * `query` is normalized like the table's normalizedName. A tag matches when its name contains
     * the query, or when pg_trgm finds the query close to a part of the name (`<%`).
     */
    search(query: string, limit: number) {
      const contains = `%${escapeLike(query)}%`;
      const startsWith = `${escapeLike(query)}%`;

      return run(
        () =>
          db
            .selectFrom('tag')
            .leftJoin('user_tag_xref', 'user_tag_xref.tagId', 'tag.id')
            .select(['tag.id', 'tag.name'])
            .where((eb) =>
              eb.or([
                eb('tag.normalizedName', 'like', contains),
                sql<boolean>`${query} <% tag."normalizedName"`,
              ])
            )
            .groupBy('tag.id')
            .orderBy(sql`tag."normalizedName" = ${query}`, 'desc')
            .orderBy(sql`tag."normalizedName" like ${startsWith}`, 'desc')
            .orderBy(sql`word_similarity(${query}, tag."normalizedName")`, 'desc')
            .orderBy(sql`count(user_tag_xref."userId")`, 'desc')
            .orderBy('tag.name')
            .limit(limit)
            .execute(),
        { errorHandlers: {} }
      );
    },
  };
}
