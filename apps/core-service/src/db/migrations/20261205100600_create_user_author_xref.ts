import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('user_author_xref', function (table) {
    table
      .integer('userId')
      .notNullable()
      .references('id')
      .inTable('user')
      .onDelete('CASCADE')
      .withKeyName('user_author_xref_user_fkey');
    table
      .integer('authorId')
      .notNullable()
      .references('id')
      .inTable('author')
      .onDelete('RESTRICT')
      .withKeyName('user_author_xref_author_fkey');
    table.integer('position').notNullable();
    table.primary(['userId', 'authorId'], { constraintName: 'user_author_xref_pkey' });
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('user_author_xref');
}
