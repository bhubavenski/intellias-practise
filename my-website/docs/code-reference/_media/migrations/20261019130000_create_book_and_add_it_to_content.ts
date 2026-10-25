import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('book', function (table) {
    table.increments('id', { primaryKey: true });
    table.text('openLibraryKey').notNullable();
    table.text('title').notNullable();
    table.specificType('authorNames', 'text[]').notNullable().defaultTo('{}');
    table.integer('firstPublishYear');
    table.integer('coverId');
    // The title and the authors, lowercased, which the app writes with the row: a generated column
    // can't join an array, since array_to_string isn't immutable.
    table.text('searchText').notNullable();
    table.unique(['openLibraryKey'], { indexName: 'book_open_library_key_key' });
  });
  // pg_trgm comes from the tag table's migration.
  await knex.raw('CREATE INDEX book_search_text_trgm_idx ON book USING gin ("searchText" gin_trgm_ops)');

  await knex.schema.alterTable('content', function (table) {
    table
      .integer('bookId')
      .references('id')
      .inTable('book')
      .onDelete('RESTRICT')
      .withKeyName('content_book_fkey');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('content', function (table) {
    table.dropColumn('bookId');
  });
  await knex.schema.dropTableIfExists('book');
}
