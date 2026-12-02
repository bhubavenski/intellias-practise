import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('user', function (table) {
    table.dropNullable('name');
    table.dropNullable('password');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('user', function (table) {
    table.setNullable('name');
    table.setNullable('password');
  });
}
