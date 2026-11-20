import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('user_social_link', function (table) {
    table
      .integer('userId')
      .notNullable()
      .references('id')
      .inTable('user')
      .onDelete('CASCADE')
      .withKeyName('user_social_link_user_fkey');
    table
      .text('platform')
      .notNullable()
      .checkIn(['linkedin', 'x'], 'user_social_link_platform_check');
    table.text('url').notNullable();
    table.primary(['userId', 'platform'], { constraintName: 'user_social_link_pkey' });
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('user_social_link');
}
