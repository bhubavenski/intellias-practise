import type { Knex } from 'knex';

/**
 * Names that are equal under this, trimmed, lowercased and with runs of whitespace collapsed, are
 * one tag.
 */
const NORMALIZED_NAME = `lower(btrim(regexp_replace(name, '\\s+', ' ', 'g')))`;

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('tag', function (table) {
    table.increments('id');
    table.text('name').notNullable();
    table.specificType('normalizedName', `text GENERATED ALWAYS AS (${NORMALIZED_NAME}) STORED`);
    table.unique(['normalizedName'], { indexName: 'tag_normalized_name_key' });
  });
  await knex.raw(
    'CREATE INDEX tag_normalized_name_trgm_idx ON tag USING gin ("normalizedName" gin_trgm_ops)'
  );
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('tag');
}
