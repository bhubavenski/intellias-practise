import type { Knex } from 'knex';

/**
 * Class Table Inheritance: `content` holds what every kind of content has, so that likes,
 * comments and tags point to one table, and each kind adds its own table by the same id. Posts are
 * the first kind; notes and forum topics will be the next.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('content', function (table) {
    table.increments('id', { primaryKey: true });
    table
      .integer('authorId')
      .notNullable()
      .references('id')
      .inTable('user')
      .onDelete('CASCADE')
      .withKeyName('content_author_fkey');
    table.text('kind').notNullable().checkIn(['post'], 'content_kind_check');
    table
      .text('visibility')
      .notNullable()
      .checkIn(['public', 'followers', 'private'], 'content_visibility_check');
    table.timestamp('createdAt', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamp('updatedAt', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table
      .integer('bookId')
      .references('id')
      .inTable('book')
      .onDelete('RESTRICT')
      .withKeyName('content_book_fkey');
    // The client's key for the request that published the content. Null for the seeds' content.
    table.uuid('idempotencyKey');
    // A wall: one author's content, the newest first.
    table.index(['authorId', 'id'], 'content_author_id_idx');
    table.unique(['authorId', 'idempotencyKey'], {
      indexName: 'content_author_idempotency_key_key',
    });
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('content');
}
