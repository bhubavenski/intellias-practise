import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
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
    // Counts a comment's likes; the key starts with the user.
    table.index(['commentId'], 'comment_like_xref_comment_idx');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('comment_like_xref');
}
