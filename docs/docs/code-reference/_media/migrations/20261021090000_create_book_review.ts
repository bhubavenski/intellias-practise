import type { Knex } from 'knex';

const SCALES = ['overall', 'difficulty', 'depth', 'relevance', 'applicability', 'timeliness'];

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('book_review', function (table) {
    table.increments('id', { primaryKey: true });
    table
      .integer('userId')
      .notNullable()
      .references('id')
      .inTable('user')
      .onDelete('CASCADE')
      .withKeyName('book_review_user_fkey');
    table
      .integer('bookId')
      .notNullable()
      .references('id')
      .inTable('book')
      .onDelete('CASCADE')
      .withKeyName('book_review_book_fkey');
    table.smallint('overall').notNullable();
    table.smallint('difficulty');
    table.smallint('depth');
    table.smallint('relevance');
    table.smallint('applicability');
    table.smallint('timeliness');
    table.text('text').notNullable().defaultTo('');
    table.timestamp('createdAt', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamp('updatedAt', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    // A user has one review of a book.
    table.unique(['userId', 'bookId'], { indexName: 'book_review_user_book_key' });
    // A page of a book's reviews, the newest first, and the averages of a book's scores.
    table.index(['bookId', 'id'], 'book_review_book_id_idx');
  });

  for (const scale of SCALES) {
    const check = `book_review_${scale}_check`;
    await knex.raw(
      `ALTER TABLE book_review ADD CONSTRAINT ${check} CHECK (${scale} BETWEEN 1 AND 5)`
    );
  }
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('book_review');
}
