import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('author', function (table) {
    table.increments('id', { primaryKey: true });
    table.text('openLibraryKey').notNullable();
    table.text('name').notNullable();
    table.text('topWork');
    table.unique(['openLibraryKey'], { indexName: 'author_open_library_key_key' });
  });
  await knex.raw('CREATE INDEX author_name_trgm_idx ON author USING gin (name gin_trgm_ops)');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('author');
}
