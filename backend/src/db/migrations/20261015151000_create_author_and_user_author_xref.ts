import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('author', function (table) {
    table.increments('id');
    table.text('openLibraryKey').notNullable();
    table.text('name').notNullable();
    table.text('topWork');
    table.unique(['openLibraryKey'], { indexName: 'author_open_library_key_key' });
  });
  // pg_trgm comes from the tag table's migration.
  await knex.raw('CREATE INDEX author_name_trgm_idx ON author USING gin (name gin_trgm_ops)');

  await knex.schema.createTable('user_author_xref', function (table) {
    table
      .integer('userId')
      .notNullable()
      .references('id')
      .inTable('user')
      .onDelete('CASCADE')
      .withKeyName('user_author_xref_user_fkey');
    table
      .integer('authorId')
      .notNullable()
      .references('id')
      .inTable('author')
      .onDelete('RESTRICT')
      .withKeyName('user_author_xref_author_fkey');
    table.integer('position').notNullable();
    table.primary(['userId', 'authorId'], { constraintName: 'user_author_xref_pkey' });
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('user_author_xref');
  await knex.schema.dropTableIfExists('author');
}
