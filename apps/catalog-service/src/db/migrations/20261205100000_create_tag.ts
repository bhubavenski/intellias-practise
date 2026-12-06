import type { Knex } from 'knex';

/**
 * Names that are equal under this, trimmed, lowercased and with runs of whitespace collapsed, are
 * one tag, as in core-service's `tag` table.
 */
const NORMALIZED_NAME = `lower(btrim(regexp_replace(name, '\\s+', ' ', 'g')))`;

/** A copy of core-service's tags that the books have, with core-service's ids. */
export async function up(knex: Knex): Promise<void> {
  // The trigram indexes of the later tables need it. Trusted since Postgres 13, so the database's
  // owner can create it without being a superuser.
  await knex.raw('CREATE EXTENSION IF NOT EXISTS pg_trgm');

  await knex.schema.createTable('tag', function (table) {
    table.integer('id').primary({ constraintName: 'tag_pkey' });
    table.text('name').notNullable();
    table.specificType('normalizedName', `text GENERATED ALWAYS AS (${NORMALIZED_NAME}) STORED`);
    table.unique(['normalizedName'], { indexName: 'tag_normalized_name_key' });
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('tag');
  await knex.raw('DROP EXTENSION IF EXISTS pg_trgm');
}
