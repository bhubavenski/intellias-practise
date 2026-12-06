import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('user_tag_xref', function (table) {
    table
      .integer('userId')
      .notNullable()
      .references('id')
      .inTable('user')
      .onDelete('CASCADE')
      .withKeyName('user_tag_xref_user_fkey');
    table
      .integer('tagId')
      .notNullable()
      .references('id')
      .inTable('tag')
      .onDelete('RESTRICT')
      .withKeyName('user_tag_xref_tag_fkey');
    table.integer('position').notNullable();
    table.primary(['userId', 'tagId'], { constraintName: 'user_tag_xref_pkey' });
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('user_tag_xref');
}
