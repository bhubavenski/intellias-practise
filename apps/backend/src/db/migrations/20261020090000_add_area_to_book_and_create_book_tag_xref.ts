import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // The books stored so far came from Open Library when a post first linked them, so they have no
  // area. The catalog's seed stores them again, with one.
  await knex('content').update({ bookId: null });
  await knex('book').delete();

  await knex.schema.alterTable('book', function (table) {
    table.text('area').notNullable();
    table.index(['area'], 'book_area_idx');
  });
  await knex.raw(
    `ALTER TABLE book ADD CONSTRAINT book_area_check CHECK (area IN ('languages', 'frontend', 'backend', 'mobile', 'databases', 'security', 'devops', 'architecture', 'testing', 'algorithms', 'ai'))`
  );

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
  await knex.schema.alterTable('book', function (table) {
    table.dropColumn('area');
  });
}
