import type { Knex } from 'knex';

/**
 * Names that are equal under this, trimmed, lowercased and with runs of whitespace collapsed, are
 * one tag.
 */
const NORMALIZED_NAME = `lower(btrim(regexp_replace(name, '\\s+', ' ', 'g')))`;

export async function up(knex: Knex): Promise<void> {
  // Trusted since Postgres 13, so the database's owner can create it without being a superuser.
  await knex.raw('CREATE EXTENSION IF NOT EXISTS pg_trgm');

  await knex.schema.createTable('tag', function (table) {
    table.increments('id');
    table.text('name').notNullable();
    table.specificType('normalizedName', `text GENERATED ALWAYS AS (${NORMALIZED_NAME}) STORED`);
    table.unique(['normalizedName'], { indexName: 'tag_normalized_name_key' });
  });
  await knex.raw(
    'CREATE INDEX tag_normalized_name_trgm_idx ON tag USING gin ("normalizedName" gin_trgm_ops)'
  );

  await knex.schema.createTable('user_interest', function (table) {
    table
      .integer('userId')
      .notNullable()
      .references('id')
      .inTable('user')
      .onDelete('CASCADE')
      .withKeyName('user_interest_user_fkey');
    table
      .integer('tagId')
      .notNullable()
      .references('id')
      .inTable('tag')
      .onDelete('RESTRICT')
      .withKeyName('user_interest_tag_fkey');
    table.integer('position').notNullable();
    table.primary(['userId', 'tagId'], { constraintName: 'user_interest_pkey' });
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('user_interest');
  await knex.schema.dropTableIfExists('tag');
  await knex.raw('DROP EXTENSION IF EXISTS pg_trgm');
}
