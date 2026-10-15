import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // The existing users have no email to fill the NOT NULL column with. Their refresh tokens,
  // social links and interests go with them, through ON DELETE CASCADE.
  await knex('user').delete();

  await knex.schema.alterTable('user', function (table) {
    table.text('email').notNullable();
    table.boolean('emailIsPublic').notNullable().defaultTo(false);
  });
  await knex.raw('CREATE UNIQUE INDEX user_email_key ON "user" (lower(email))');
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP INDEX user_email_key');
  await knex.schema.alterTable('user', function (table) {
    table.dropColumn('emailIsPublic');
    table.dropColumn('email');
  });
}
