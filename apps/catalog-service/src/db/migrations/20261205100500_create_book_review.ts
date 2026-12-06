import type { Knex } from 'knex';

/** The scores besides `overall` are optional; each is 1 to 5. */
const OPTIONAL_SCALES = ['difficulty', 'depth', 'relevance', 'applicability', 'timeliness'];

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('book_review', function (table) {
    table.increments('id', { primaryKey: true });
    // A user that core-service deletes takes their reviews with them, when the user.deleted event
    // deletes the copy.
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
    table.smallint('overall').notNullable().checkBetween([1, 5], 'book_review_overall_check');
    for (const scale of OPTIONAL_SCALES) {
      table.smallint(scale).checkBetween([1, 5], `book_review_${scale}_check`);
    }
    table.text('text').notNullable().defaultTo('');
    table.timestamp('createdAt', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamp('updatedAt', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    // A user has one review of a book.
    table.unique(['userId', 'bookId'], { indexName: 'book_review_user_book_key' });
    // A page of a book's reviews, the newest first, and the averages of a book's scores.
    table.index(['bookId', 'id'], 'book_review_book_id_idx');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('book_review');
}
