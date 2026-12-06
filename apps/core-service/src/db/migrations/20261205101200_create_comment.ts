import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('comment', function (table) {
    table.increments('id', { primaryKey: true });
    table
      .integer('contentId')
      .notNullable()
      .references('id')
      .inTable('content')
      .onDelete('CASCADE')
      .withKeyName('comment_content_fkey');
    table
      .integer('authorId')
      .notNullable()
      .references('id')
      .inTable('user')
      .onDelete('CASCADE')
      .withKeyName('comment_author_fkey');
    // Its replies go with it.
    table
      .integer('parentCommentId')
      .references('id')
      .inTable('comment')
      .onDelete('CASCADE')
      .withKeyName('comment_parent_fkey');
    table.text('text').notNullable();
    table.timestamp('createdAt', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    // A page of a content's comments, or of a comment's replies, the oldest first.
    table.index(['contentId', 'parentCommentId', 'id'], 'comment_content_parent_id_idx');
    table.index(['parentCommentId'], 'comment_parent_idx');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('comment');
}
