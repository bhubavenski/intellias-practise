import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // The trigram indexes of this table and of the later ones need it. Trusted since Postgres 13, so
  // the database's owner can create it without being a superuser.
  await knex.raw('CREATE EXTENSION IF NOT EXISTS pg_trgm');

  await knex.schema.createTable('user', function (table) {
    table.increments('id');
    table.text('name').notNullable().unique({ indexName: 'user_name_key' });
    table.text('password').notNullable();
    table.text('email').notNullable();
    table.boolean('emailIsPublic').notNullable().defaultTo(false);
    // Their foreign keys come with the image table, whose rows point back to their owner.
    table.uuid('avatarImageId');
    table.uuid('coverImageId');
    table.text('bio').notNullable().defaultTo('');
    table.check('char_length(bio) <= 400', {}, 'user_bio_length_check');
  });
  await knex.raw('CREATE UNIQUE INDEX user_email_key ON "user" (lower(email))');
  await knex.raw('CREATE INDEX user_name_trgm_idx ON "user" USING gin (name gin_trgm_ops)');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('user');
  await knex.raw('DROP EXTENSION IF EXISTS pg_trgm');
}
