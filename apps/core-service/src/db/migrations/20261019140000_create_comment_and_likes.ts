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

  await knex.schema.createTable('content_like_xref', function (table) {
    table
      .integer('userId')
      .notNullable()
      .references('id')
      .inTable('user')
      .onDelete('CASCADE')
      .withKeyName('content_like_xref_user_fkey');
    table
      .integer('contentId')
      .notNullable()
      .references('id')
      .inTable('content')
      .onDelete('CASCADE')
      .withKeyName('content_like_xref_content_fkey');
    table.timestamp('createdAt', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.primary(['userId', 'contentId'], { constraintName: 'content_like_xref_pkey' });
    // Counts a content's likes; the key starts with the user.
    table.index(['contentId'], 'content_like_xref_content_idx');
  });

  await knex.schema.createTable('comment_like_xref', function (table) {
    table
      .integer('userId')
      .notNullable()
      .references('id')
      .inTable('user')
      .onDelete('CASCADE')
      .withKeyName('comment_like_xref_user_fkey');
    table
      .integer('commentId')
      .notNullable()
      .references('id')
      .inTable('comment')
      .onDelete('CASCADE')
      .withKeyName('comment_like_xref_comment_fkey');
    table.timestamp('createdAt', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.primary(['userId', 'commentId'], { constraintName: 'comment_like_xref_pkey' });
    table.index(['commentId'], 'comment_like_xref_comment_idx');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('comment_like_xref');
  await knex.schema.dropTableIfExists('content_like_xref');
  await knex.schema.dropTableIfExists('comment');
}
