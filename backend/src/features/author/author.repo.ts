import { sql } from 'kysely';
import { BaseRepo, escapeLike } from '../../lib/repo/index.ts';
import type { Author } from './author.schemas.ts';

class AuthorRepo extends BaseRepo<'author'> {
  constructor() {
    super('author');
  }

  /**
   * `query` is trimmed, lowercased and has its runs of whitespace collapsed. An author matches
   * when their name contains the query in any case, or when pg_trgm finds the query close to a
   * part of the name (`<%`).
   */
  search(query: string, limit: number) {
    const contains = `%${escapeLike(query)}%`;
    const startsWith = `${escapeLike(query)}%`;

    return this.read<Author[]>(() =>
      this.db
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
        .execute()
    );
  }

  findByKey(openLibraryKey: string) {
    return this.read<Author | undefined>(() =>
      this.db
        .selectFrom('author')
        .select(['id', 'name', 'openLibraryKey', 'topWork'])
        .where('openLibraryKey', '=', openLibraryKey)
        .executeTakeFirst()
    );
  }
}

export const authorRepo = new AuthorRepo();
