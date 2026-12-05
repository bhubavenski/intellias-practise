import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('book_tag_xref', function (table) {
    table
      .integer('bookId')
      .notNullable()
      .references('id')
      .inTable('book')
      .onDelete('CASCADE')
      .withKeyName('book_tag_xref_book_fkey');
    table
      .integer('tagId')
      .notNullable()
      .references('id')
      .inTable('tag')
      .onDelete('CASCADE')
      .withKeyName('book_tag_xref_tag_fkey');
    table.primary(['bookId', 'tagId'], { constraintName: 'book_tag_xref_pkey' });
    // Finds a tag's books; the key starts with the book.
    table.index(['tagId'], 'book_tag_xref_tag_idx');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('book_tag_xref');
}
