import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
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
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('content_like_xref');
}
