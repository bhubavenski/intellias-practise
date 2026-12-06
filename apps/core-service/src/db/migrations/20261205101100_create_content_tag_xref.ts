import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('content_tag_xref', function (table) {
    table
      .integer('contentId')
      .notNullable()
      .references('id')
      .inTable('content')
      .onDelete('CASCADE')
      .withKeyName('content_tag_xref_content_fkey');
    table
      .integer('tagId')
      .notNullable()
      .references('id')
      .inTable('tag')
      .onDelete('RESTRICT')
      .withKeyName('content_tag_xref_tag_fkey');
    table.integer('position').notNullable();
    table.primary(['contentId', 'tagId'], { constraintName: 'content_tag_xref_pkey' });
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('content_tag_xref');
}
