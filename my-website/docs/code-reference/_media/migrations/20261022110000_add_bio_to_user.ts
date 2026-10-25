import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('user', function (table) {
    table.text('bio').notNullable().defaultTo('');
  });
  await knex.raw('ALTER TABLE "user" ADD CONSTRAINT user_bio_length_check CHECK (char_length(bio) <= 400)');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('user', function (table) {
    table.dropColumn('bio');
  });
}
