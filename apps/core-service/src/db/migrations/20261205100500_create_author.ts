import type { Knex } from 'knex';

/** core-service's copy of catalog-service's authors, with catalog-service's ids. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('author', function (table) {
    table.integer('id').primary({ constraintName: 'author_pkey' });
    table.text('openLibraryKey').notNullable();
    table.text('name').notNullable();
    table.text('topWork');
    table.unique(['openLibraryKey'], { indexName: 'author_open_library_key_key' });
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('author');
}
